import {type FormEvent, type KeyboardEvent, useEffect, useRef, useState} from 'react';
import {ArrowUp, Loader2, Mic, Square, X} from 'lucide-react';

interface VoiceComposerProps {
  isRecording: boolean;
  isTranscribing: boolean;
  isThinking: boolean;
  recordingDurationSec: number;
  recordingLevels: number[];
  onSendText: (text: string) => void;
  onStartRecording: () => void;
  onStopAndSendRecording: () => void;
  onCancelRecording: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function VoiceComposer({
  isRecording,
  isTranscribing,
  isThinking,
  recordingDurationSec,
  recordingLevels,
  onSendText,
  onStartRecording,
  onStopAndSendRecording,
  onCancelRecording,
}: VoiceComposerProps) {
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [draft]);

  const busy = isThinking || isTranscribing;
  const canSendText = draft.trim().length > 0 && !busy && !isRecording;

  const submitDraft = () => {
    const trimmed = draft.trim();
    if (!trimmed || busy || isRecording) return;
    onSendText(trimmed);
    setDraft('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitDraft();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submitDraft();
    }
  };

  return (
    <footer className="pb-safe shrink-0 border-t border-line bg-surface px-3 pt-3 sm:px-6 sm:pt-4">
      <div className="mx-auto max-w-3xl">
        {isRecording ? (
          <div className="flex min-h-[58px] items-center justify-between gap-3 rounded-2xl border border-accent/35 bg-accent-soft px-3 py-2 sm:px-4">
            <button
              type="button"
              onClick={onCancelRecording}
              aria-label="Recording cancel karo"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex flex-1 items-center justify-center gap-3 min-w-0">
              <div className="flex h-7 items-center gap-1" aria-hidden="true">
                {recordingLevels.map((lvl, idx) => (
                  <span
                    key={idx}
                    className="w-1.5 rounded-full bg-accent transition-transform duration-100"
                    style={{
                      height: '24px',
                      transform: `scaleY(${Math.max(0.22, lvl)})`,
                    }}
                  />
                ))}
              </div>
              <span className="text-sm font-semibold text-accent tabular-nums whitespace-nowrap">
                {formatDuration(recordingDurationSec)}
              </span>
              <span className="hidden text-xs font-medium text-muted sm:inline truncate">
                Bolte raho Rehan...
              </span>
            </div>

            <button
              type="button"
              onClick={onStopAndSendRecording}
              aria-label="Stop karke bhejo"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Bhejo</span>
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex items-end gap-2 sm:gap-2.5">
            <div className="flex flex-1 items-end rounded-2xl border border-line bg-canvas px-3.5 py-1.5 transition-colors focus-within:border-slate-400 focus-within:bg-surface">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                disabled={isTranscribing}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  isTranscribing
                    ? 'Tumhari awaaz samajh raha hu...'
                    : 'Rocky ko message likho ya mic dabao...'
                }
                aria-label="Message for Rocky"
                className="max-h-32 min-h-[40px] w-full resize-none bg-transparent py-2 text-[15px] leading-snug text-ink placeholder:text-muted focus:outline-none disabled:opacity-60"
              />
            </div>

            {/* Prominent Mic button to talk to Rocky */}
            <button
              type="button"
              onClick={onStartRecording}
              disabled={busy}
              aria-label="Bol kar baat karo"
              title="Mic dabao aur bol kar baat karo"
              className="inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-accent text-white shadow-sm transition-all duration-150 hover:bg-accent-hover active:scale-[0.96] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              {isTranscribing ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </button>

            <button
              type="submit"
              disabled={!canSendText}
              aria-label="Message bhejo"
              title="Send message"
              className="inline-flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-ink text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.96] disabled:cursor-not-allowed disabled:bg-line disabled:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
          </form>
        )}

        <p className="mt-2 text-center text-xs text-muted">
          Mic dabao, Hinglish mein bolo, aur Rocky seedha awaaz mein jawab dega.
        </p>
      </div>
    </footer>
  );
}
