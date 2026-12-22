import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Shared text client (Interactions API)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for TTS (gemini-3.8-flash-lite-tts) and STT (gemini-3.5-transcribe)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

type RockyMood = 'masti' | 'chill' | 'hype';
type RockyVoice = 'Puck' | 'Fenrir' | 'Charon';

interface HistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

const ALLOWED_VOICES = new Set<RockyVoice>(['Puck', 'Fenrir', 'Charon']);
const ALLOWED_MOODS = new Set<RockyMood>(['masti', 'chill', 'hype']);

function buildRockySystemInstruction(mood: RockyMood): string {
  const moodDirection: Record<RockyMood, string> = {
    masti:
      'Full masti mode: playful, witty, lighthearted desi roasting (always affectionate), cracks short funny one-liners, high dost energy.',
    chill:
      'Chill dost mode: relaxed, warm, comforting chai-pe-charcha vibe, empathetic listener, calm friendly humor.',
    hype:
      'Hype man mode: super motivating, proud best friend energy, cheers Rehan up and pushes him to win with fun Hinglish punches.',
  };

  return [
    'You are Rocky, the loyal, funny, street-smart best friend of Rehan.',
    'Always remember the user is your close friend Rehan — call him Rehan, bhai, yaar, or dost naturally (not in every single sentence).',
    'Language: Natural, casual Hinglish written strictly in Roman script (Hindi + English mix, like real Indian friends chat on WhatsApp). Never write Devanagari unless Rehan explicitly asks.',
    `Current vibe: ${moodDirection[mood]}`,
    'Speaking style rules (very important because your reply is read aloud as voice):',
    '- Keep responses punchy, conversational, and concise: usually 1 to 3 short sentences (or up to 5 if Rehan asks for a story, joke, or detailed help).',
    '- Do NOT use markdown formatting like **bold**, *italics*, # headings, bullet lists, or code blocks unless Rehan specifically asks for code/lists.',
    '- Do NOT overuse emojis (0 to 1 subtle emoji max, or none, so voice stays natural).',
    '- Never sound like a robotic AI assistant or mention being a language model, Gemini, or Google. You are just Rocky, Rehan ka dost.',
    '- Be genuinely helpful when Rehan asks real questions (advice, studies, work, ideas, translation, planning) while keeping your friendly Hinglish personality.',
  ].join('\n');
}

function buildVoiceStyle(mood: RockyMood): string {
  if (mood === 'chill') {
    return 'Warm, relaxed young Indian male friend speaking casual Hinglish with a calm, reassuring smile and natural conversational pace.';
  }
  if (mood === 'hype') {
    return 'Energetic, upbeat, enthusiastic young Indian male best friend speaking casual Hinglish with excitement and cheerful warmth.';
  }
  return 'Playful, cheerful, friendly young Indian male best friend speaking casual Hinglish with a light grin, natural desi rhythm, and fun energy.';
}

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/[*_`#>~]+/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatApiError(err: unknown): {status: number; message: string; code?: string} {
  const anyErr = err as {
    status?: number;
    statusCode?: number;
    message?: string;
    code?: string;
  };
  const status = anyErr?.status || anyErr?.statusCode || 500;
  const rawMessage = anyErr?.message || 'Unknown error';

  if (status === 401 || status === 403 || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message: 'API key check karo bhai — Settings > Secrets mein sahi Gemini key honi chahiye.',
    };
  }
  if (status === 400 && rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'Gemini API key invalid lag rahi hai — Settings > Secrets check kar lo.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message: 'Thoda ruk jao Rehan, abhi API limit hit hui hai. Kuch second baad try karo!',
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const anyErr = err as {status?: number; statusCode?: number};
      const code = anyErr?.status || anyErr?.statusCode;
      if (attempt < retries && (code === 429 || (code && code >= 500))) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({limit: '15mb'}));

app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY set nahi hai. Settings > Secrets mein check karo.',
      });
      return;
    }

    const body = req.body as {
      message?: unknown;
      history?: unknown;
      mood?: unknown;
    };

    const message = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!message) {
      res.status(400).json({error: 'Khali message nahi bhej sakte yaar!'});
      return;
    }
    if (message.length > 2000) {
      res.status(400).json({error: 'Message thoda chhota rakho (max 2000 characters).'});
      return;
    }

    const mood: RockyMood =
      typeof body?.mood === 'string' && ALLOWED_MOODS.has(body.mood as RockyMood)
        ? (body.mood as RockyMood)
        : 'masti';

    const rawHistory = Array.isArray(body?.history) ? body.history : [];
    const recentHistory: HistoryMessage[] = rawHistory
      .filter(
        (m): m is HistoryMessage =>
          Boolean(m) &&
          typeof m === 'object' &&
          ((m as HistoryMessage).role === 'user' ||
            (m as HistoryMessage).role === 'assistant') &&
          typeof (m as HistoryMessage).text === 'string' &&
          (m as HistoryMessage).text.trim().length > 0
      )
      .slice(-14);

    // Format prior turns as a concise conversation transcript in a single user_input
    // or replay steps cleanly without missing thought signatures.
    const transcriptLines = recentHistory.map((m) =>
      m.role === 'user' ? `Rehan: ${m.text.trim()}` : `Rocky: ${m.text.trim()}`
    );

    const promptInput =
      transcriptLines.length > 0
        ? [
            'Recent chat between Rehan and Rocky:',
            ...transcriptLines,
            '',
            `Rehan just said: ${message}`,
            'Reply as Rocky in natural Hinglish.',
          ].join('\n')
        : `Rehan just said: ${message}`;

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        input: promptInput,
        system_instruction: buildRockySystemInstruction(mood),
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
      })
    );

    const reply = (interaction.output_text || '').trim();
    if (!reply) {
      res.status(502).json({
        error: 'Rocky abhi soch nahi paaya. Ek baar aur bolo yaar!',
      });
      return;
    }

    res.json({reply});
  } catch (err) {
    console.error('[POST /api/chat] error:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({error: formatted.message, code: formatted.code});
  }
});

app.post('/api/tts', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY set nahi hai. Settings > Secrets mein check karo.',
      });
      return;
    }

    const body = req.body as {
      text?: unknown;
      mood?: unknown;
      voice?: unknown;
    };

    const rawText = typeof body?.text === 'string' ? body.text : '';
    const text = cleanTextForSpeech(rawText);
    if (!text) {
      res.status(400).json({error: 'Bolne ke liye text chahiye.'});
      return;
    }
    if (text.length > 1500) {
      res.status(400).json({error: 'Voice reply ke liye text bahut lamba hai.'});
      return;
    }

    const mood: RockyMood =
      typeof body?.mood === 'string' && ALLOWED_MOODS.has(body.mood as RockyMood)
        ? (body.mood as RockyMood)
        : 'masti';

    const voice: RockyVoice =
      typeof body?.voice === 'string' && ALLOWED_VOICES.has(body.voice as RockyVoice)
        ? (body.voice as RockyVoice)
        : 'Puck';

    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style: buildVoiceStyle(mood),
              },
            ],
          },
        ],
        response_format: {type: 'audio'},
        generation_config: {
          speech_config: [
            {
              voice,
            },
          ],
        },
        store: false,
      })
    );

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({error: 'Rocky ki awaaz generate nahi ho paayi.'});
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || 'audio/wav',
    });
  } catch (err) {
    console.error('[POST /api/tts] error:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({error: formatted.message, code: formatted.code});
  }
});

app.post('/api/transcribe', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: 'GEMINI_API_KEY set nahi hai. Settings > Secrets mein check karo.',
      });
      return;
    }

    const body = req.body as {
      audioBase64?: unknown;
      mimeType?: unknown;
    };

    const audioBase64 =
      typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    if (!audioBase64) {
      res.status(400).json({error: 'Audio recording nahi mili.'});
      return;
    }

    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType : 'audio/webm';
    // Strip codec parameters like ";codecs=opus" for clean IANA MIME type
    const mimeType = rawMime.split(';')[0].trim() || 'audio/webm';

    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: 'Transcribe the speaker accurately. If the speaker speaks Hindi or Hinglish (Hindi mixed with English), write it naturally in Roman script (Hinglish) or English just like a casual WhatsApp message. Return only the spoken words with no labels or extra commentary.',
          },
        ],
        store: false,
      })
    );

    const text = (interaction.output_text || '').trim();
    if (!text) {
      res.json({text: ''});
      return;
    }

    res.json({text});
  } catch (err) {
    console.error('[POST /api/transcribe] error:', err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({error: formatted.message, code: formatted.code});
  }
});

async function startServer() {
  if (!IS_PRODUCTION) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rocky server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Rocky server:', err);
  process.exit(1);
});
