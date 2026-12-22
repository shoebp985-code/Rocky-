import {useEffect, useRef, useState} from 'react';
import {RotateCcw, SlidersHorizontal, Volume2, VolumeX} from 'lucide-react';
import {
  MOOD_OPTIONS,
  ROCKY_PORTRAIT_URL,
  VOICE_OPTIONS,
  type RockyMood,
  type RockyVoice,
} from '../types';

interface RockyPortraitHeaderProps {
  mood: RockyMood;
  voice: RockyVoice;
  autoSpeak: boolean;
  isSpeaking: boolean;
  isThinking: boolean;
  isRecording: boolean;
  isTranscribing: boolean;
  hasMessages: boolean;
  onMoodChange: (mood: RockyMood) => void;
  onVoiceChange: (voice: RockyVoice) => void;
  onToggleAutoSpeak: () => void;
  onStopSpeaking: () => void;
  onClearChat: () => void;
}

export function RockyPortraitHeader({
  mood,
  voice,
  autoSpeak,
  isSpeaking,
  isThinking,
  isRecording,
  isTranscribing,
  hasMessages,
  onMoodChange,
  onVoiceChange,
  onToggleAutoSpeak,
  onStopSpeaking,
  onClearChat,
}: RockyPortraitHeaderProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [showVoiceMenu, setShowVoiceMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showVoiceMenu) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowVoiceMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showVoiceMenu]);

  const activeStateText = isSpeaking
    ? 'Bol raha hu...'
    : isRecording
      ? 'Sun raha hu...'
      : isTranscribing
        ? 'Samajh raha hu...'
        : isThinking
          ? 'Soch raha hu...'
          : 'Rehan ka dost · Hinglish';

  const currentVoiceLabel =
    VOICE_OPTIONS.find((item) => item.id === voice)?.label || 'Josh';

  return (
    <header className="relative z-20 shrink-0 border-b border-line bg-surface">
      <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {/* Rocky's portrait prominently at the top */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              {isSpeaking && (
                <span
                  aria-hidden="true"
                  className="animate-ring-expand pointer-events-none absolute -inset-1.5 rounded-[22px] border-2 border-accent/60"
                />
              )}
              {isRecording && (
                <span
                  aria-hidden="true"
                  className="animate-ring-expand pointer-events-none absolute -inset-1.5 rounded-[22px] border-2 border-accent/50"
                />
              )}
              <div
                className={`relative h-[84px] w-[84px] overflow-hidden rounded-[20px] bg-canvas transition-transform duration-200 sm:h-[96px] sm:w-[96px] ${
                  isSpeaking
                    ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface'
                    : 'ring-1 ring-line'
                }`}
              >
                {!imgFailed ? (
                  <img
                    src={ROCKY_PORTRAIT_URL}
                    alt="Rocky — Rehan ka Hinglish AI dost"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-orange-100 via-orange-50 to-slate-200 font-display text-3xl font-bold text-accent">
                    R
                  </div>
                )}
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[28px] leading-tight">
                  Rocky
                </h1>
                {isSpeaking && (
                  <button
                    type="button"
                    onClick={onStopSpeaking}
                    aria-label="Rocky ko chup karao"
                    title="Rokne ke liye tap karo"
                    className="inline-flex h-7 items-center gap-1 rounded-lg bg-accent-soft px-2.5 text-accent transition-colors hover:bg-orange-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span className="animate-voice-bar-1 h-3 w-[3px] rounded-full bg-accent" />
                    <span className="animate-voice-bar-2 h-3.5 w-[3px] rounded-full bg-accent" />
                    <span className="animate-voice-bar-3 h-2.5 w-[3px] rounded-full bg-accent" />
                    <span className="ml-1 text-xs font-semibold whitespace-nowrap">Stop</span>
                  </button>
                )}
              </div>

              <p
                className={`mt-0.5 text-sm leading-snug truncate ${
                  isSpeaking || isRecording || isThinking || isTranscribing
                    ? 'font-medium text-accent'
                    : 'text-muted'
                }`}
              >
                {activeStateText}
              </p>

              {/* Interactive Mood Segmented Control */}
              <div
                role="group"
                aria-label="Rocky ka mood chuno"
                className="mt-2.5 inline-flex items-center gap-0.5 rounded-xl bg-canvas p-1"
              >
                {MOOD_OPTIONS.map((option) => {
                  const active = mood === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onMoodChange(option.id)}
                      className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-semibold whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                        active
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right action controls */}
          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            <button
              type="button"
              onClick={onToggleAutoSpeak}
              aria-pressed={autoSpeak}
              title={
                autoSpeak
                  ? 'Auto voice reply chalu hai — band karne ke liye dabao'
                  : 'Auto voice reply band hai — chalu karne ke liye dabao'
              }
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                autoSpeak
                  ? 'border-accent/25 bg-accent-soft text-accent hover:bg-orange-100'
                  : 'border-line bg-surface text-muted hover:border-slate-300 hover:text-ink'
              }`}
            >
              {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              <span>{autoSpeak ? 'Voice On' : 'Voice Off'}</span>
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setShowVoiceMenu((prev) => !prev)}
                aria-expanded={showVoiceMenu}
                aria-haspopup="menu"
                title="Rocky ki awaaz chuno"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink whitespace-nowrap shrink-0 transition-colors hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-muted" />
                <span>{currentVoiceLabel}</span>
              </button>

              {showVoiceMenu && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-48 rounded-2xl border border-line bg-surface p-1.5 shadow-lg shadow-slate-900/8"
                >
                  <div className="px-3 py-1.5 text-xs font-semibold text-muted">
                    Rocky ki Awaaz
                  </div>
                  {VOICE_OPTIONS.map((option) => {
                    const selected = voice === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={selected}
                        onClick={() => {
                          onVoiceChange(option.id);
                          setShowVoiceMenu(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          selected ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-canvas'
                        }`}
                      >
                        <span className="text-sm font-semibold">{option.label}</span>
                        <span className="text-xs text-muted">{option.desc}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {hasMessages && (
              <button
                type="button"
                onClick={onClearChat}
                aria-label="Nayi chat shuru karo"
                title="Chat clear karo"
                className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-line bg-surface text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
