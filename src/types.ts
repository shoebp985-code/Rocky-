export type RockyMood = 'masti' | 'chill' | 'hype';
export type RockyVoice = 'Puck' | 'Fenrir' | 'Charon';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  viaVoice?: boolean;
}

export interface RockyPreferences {
  autoSpeak: boolean;
  mood: RockyMood;
  voice: RockyVoice;
}

export const ROCKY_PORTRAIT_URL = '/src/assets/images/rocky_portrait_1797955994702.jpg';

export const MOOD_OPTIONS: Array<{id: RockyMood; label: string; desc: string}> = [
  {id: 'masti', label: 'Masti', desc: 'Jokes & banter'},
  {id: 'chill', label: 'Chill', desc: 'Relaxed dost'},
  {id: 'hype', label: 'Hype', desc: 'Full josh'},
];

export const VOICE_OPTIONS: Array<{id: RockyVoice; label: string; desc: string}> = [
  {id: 'Puck', label: 'Josh', desc: 'Bright & fun'},
  {id: 'Fenrir', label: 'Deep', desc: 'Bold & warm'},
  {id: 'Charon', label: 'Calm', desc: 'Steady & chill'},
];

export const STARTER_PROMPTS: string[] = [
  'Aaj kya scene hai Rocky?',
  'Koi mast joke sunao bhai',
  'Thoda bore ho raha hu yaar',
  'Aaj ke liye solid motivation do',
];
