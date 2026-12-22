import {useCallback, useEffect, useState} from 'react';
import {ChatMessageList} from './components/ChatMessageList';
import {RockyPortraitHeader} from './components/RockyPortraitHeader';
import {VoiceComposer} from './components/VoiceComposer';
import {useRockyAudio} from './hooks/useRockyAudio';
import {useVoiceRecorder} from './hooks/useVoiceRecorder';
import type {ChatMessage, RockyMood, RockyPreferences, RockyVoice} from './types';

const HISTORY_STORAGE_KEY = 'rocky_chat_history_v1';
const PREFS_STORAGE_KEY = 'rocky_prefs_v1';

const DEFAULT_PREFS: RockyPreferences = {
  autoSpeak: true,
  mood: 'masti',
  voice: 'Puck',
};

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function loadMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ChatMessage =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as ChatMessage).id === 'string' &&
          ((item as ChatMessage).role === 'user' ||
            (item as ChatMessage).role === 'assistant') &&
          typeof (item as ChatMessage).text === 'string'
      )
      .slice(-60);
  } catch {
    return [];
  }
}

function loadPrefs(): RockyPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<RockyPreferences>;
    return {
      autoSpeak: typeof parsed.autoSpeak === 'boolean' ? parsed.autoSpeak : true,
      mood:
        parsed.mood === 'masti' || parsed.mood === 'chill' || parsed.mood === 'hype'
          ? parsed.mood
          : 'masti',
      voice:
        parsed.voice === 'Puck' ||
        parsed.voice === 'Fenrir' ||
        parsed.voice === 'Charon'
          ? parsed.voice
          : 'Puck',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadMessages());
  const [prefs, setPrefs] = useState<RockyPreferences>(() => loadPrefs());
  const [isThinking, setIsThinking] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const audio = useRockyAudio();
  const recorder = useVoiceRecorder();

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(messages.slice(-60)));
    } catch {
      // Ignore storage quota issues
    }
  }, [messages]);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota issues
    }
  }, [prefs]);

  const sendMessage = useCallback(
    async (rawText: string, viaVoice = false) => {
      const text = rawText.trim();
      if (!text || isThinking) return;

      setChatError(null);
      audio.clearAudioError();
      recorder.clearMicError();

      const userMsg: ChatMessage = {
        id: makeId(),
        role: 'user',
        text,
        timestamp: Date.now(),
        viaVoice,
      };

      const historySnapshot = messages.slice(-14).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setMessages((prev) => [...prev, userMsg]);
      setIsThinking(true);

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            message: text,
            history: historySnapshot,
            mood: prefs.mood,
          }),
        });

        const data = (await response.json().catch(() => ({}))) as {
          reply?: string;
          error?: string;
        };

        if (!response.ok || !data.reply) {
          throw new Error(data.error || 'Rocky abhi reply nahi de paaya. Dubara try karo!');
        }

        const rockyMsg: ChatMessage = {
          id: makeId(),
          role: 'assistant',
          text: data.reply,
          timestamp: Date.now(),
        };

        setMessages((prev) => [...prev, rockyMsg]);
        setIsThinking(false);

        if (prefs.autoSpeak) {
          void audio.playMessage(rockyMsg.id, rockyMsg.text, prefs.mood, prefs.voice);
        }
      } catch (err) {
        setIsThinking(false);
        setChatError(
          err instanceof Error
            ? err.message
            : 'Network problem aa gayi bhai, dubara bhejo!'
        );
      }
    },
    [audio, isThinking, messages, prefs.autoSpeak, prefs.mood, prefs.voice, recorder]
  );

  const handleStartRecording = useCallback(async () => {
    setChatError(null);
    audio.clearAudioError();
    audio.stopAudio();
    await recorder.startRecording();
  }, [audio, recorder]);

  const handleStopAndSendRecording = useCallback(async () => {
    const result = await recorder.stopRecording();
    if (!result) return;

    setIsTranscribing(true);
    setChatError(null);

    try {
      const response = await fetch('/api/transcribe', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          audioBase64: result.audioBase64,
          mimeType: result.mimeType,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        text?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || 'Awaaz samajh nahi aayi, dubara bolo yaar.');
      }

      const transcript = (data.text || '').trim();
      setIsTranscribing(false);

      if (!transcript) {
        setChatError('Kuch sunai nahi diya bhai — mic ke thoda paas bol kar try karo!');
        return;
      }

      await sendMessage(transcript, true);
    } catch (err) {
      setIsTranscribing(false);
      setChatError(
        err instanceof Error
          ? err.message
          : 'Voice transcribe nahi ho paayi, ek baar aur try karo.'
      );
    }
  }, [recorder, sendMessage]);

  const handleMoodChange = useCallback((mood: RockyMood) => {
    setPrefs((prev) => ({...prev, mood}));
  }, []);

  const handleVoiceChange = useCallback((voice: RockyVoice) => {
    setPrefs((prev) => ({...prev, voice}));
  }, []);

  const handleToggleAutoSpeak = useCallback(() => {
    setPrefs((prev) => {
      const next = !prev.autoSpeak;
      if (!next) {
        audio.stopAudio();
      }
      return {...prev, autoSpeak: next};
    });
  }, [audio]);

  const handleClearChat = useCallback(() => {
    audio.stopAudio();
    setChatError(null);
    setMessages([]);
  }, [audio]);

  const handlePlayMessage = useCallback(
    (msg: ChatMessage) => {
      void audio.playMessage(msg.id, msg.text, prefs.mood, prefs.voice);
    },
    [audio, prefs.mood, prefs.voice]
  );

  const activeError = chatError || recorder.micError || audio.audioError;

  const dismissAllErrors = useCallback(() => {
    setChatError(null);
    recorder.clearMicError();
    audio.clearAudioError();
  }, [audio, recorder]);

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-canvas">
      <RockyPortraitHeader
        mood={prefs.mood}
        voice={prefs.voice}
        autoSpeak={prefs.autoSpeak}
        isSpeaking={audio.isSpeaking}
        isThinking={isThinking}
        isRecording={recorder.isRecording}
        isTranscribing={isTranscribing}
        hasMessages={messages.length > 0}
        onMoodChange={handleMoodChange}
        onVoiceChange={handleVoiceChange}
        onToggleAutoSpeak={handleToggleAutoSpeak}
        onStopSpeaking={audio.stopAudio}
        onClearChat={handleClearChat}
      />

      <ChatMessageList
        messages={messages}
        isThinking={isThinking}
        speakingMessageId={audio.speakingMessageId}
        loadingAudioMessageId={audio.loadingAudioMessageId}
        errorMessage={activeError}
        onPlayMessage={handlePlayMessage}
        onSelectStarter={(prompt) => void sendMessage(prompt, false)}
        onDismissError={dismissAllErrors}
      />

      <VoiceComposer
        isRecording={recorder.isRecording}
        isTranscribing={isTranscribing}
        isThinking={isThinking}
        recordingDurationSec={recorder.durationSec}
        recordingLevels={recorder.levels}
        onSendText={(text) => void sendMessage(text, false)}
        onStartRecording={() => void handleStartRecording()}
        onStopAndSendRecording={() => void handleStopAndSendRecording()}
        onCancelRecording={recorder.cancelRecording}
      />
    </div>
  );
}
