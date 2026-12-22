import {useEffect, useRef, useState} from 'react';
import {AlertCircle, Loader2, Mic, Square, Volume2, X} from 'lucide-react';
import {
  ROCKY_PORTRAIT_URL,
  STARTER_PROMPTS,
  type ChatMessage,
} from '../types';

interface ChatMessageListProps {
  messages: ChatMessage[];
  isThinking: boolean;
  speakingMessageId: string | null;
  loadingAudioMessageId: string | null;
  errorMessage: string | null;
  onPlayMessage: (msg: ChatMessage) => void;
  onSelectStarter: (prompt: string) => void;
  onDismissError: () => void;
}

function formatTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function ChatMessageList({
  messages,
  isThinking,
  speakingMessageId,
  loadingAudioMessageId,
  errorMessage,
  onPlayMessage,
  onSelectStarter,
  onDismissError,
}: ChatMessageListProps) {
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [messages, isThinking, errorMessage]);

  return (
    <main className="chat-scroll flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        {messages.length === 0 && !isThinking ? (
          <div className="flex flex-col items-center justify-center py-8 text-center sm:py-12">
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl text-balance">
              Oye Rehan! Bol bhai, aaj kya scene hai?
            </h2>
            <p className="mt-2.5 max-w-md text-sm leading-relaxed text-muted sm:text-[15px]">
              Neeche likh kar message bhejo ya orange mic dabakar seedha bol kar
              baat karo — mai bhi awaaz mein jawab dunga.
            </p>

            <div className="mt-7 grid w-full max-w-lg grid-cols-1 gap-2.5 sm:grid-cols-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSelectStarter(prompt)}
                  className="min-h-[48px] rounded-2xl border border-line bg-surface px-4 py-3 text-left text-sm font-medium text-ink transition-all duration-150 hover:border-accent/40 hover:bg-accent-soft hover:text-accent active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isRocky = msg.role === 'assistant';
            const isPlaying = speakingMessageId === msg.id;
            const isLoadingAudio = loadingAudioMessageId === msg.id;

            if (isRocky) {
              return (
                <article
                  key={msg.id}
                  className="animate-msg-in flex items-end gap-2.5 sm:gap-3"
                >
                  <div className="h-8 w-8 shrink-0 overflow-hidden rounded-xl bg-surface ring-1 ring-line">
                    {!avatarFailed ? (
                      <img
                        src={ROCKY_PORTRAIT_URL}
                        alt="Rocky"
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-accent-soft font-display text-xs font-bold text-accent">
                        R
                      </div>
                    )}
                  </div>

                  <div className="flex max-w-[82%] flex-col items-start gap-1.5 sm:max-w-[75%]">
                    <div className="rounded-[20px] rounded-bl-md border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink shadow-xs">
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                    </div>

                    <div className="flex items-center gap-3 px-1">
                      <button
                        type="button"
                        onClick={() => onPlayMessage(msg)}
                        disabled={isLoadingAudio}
                        className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          isPlaying
                            ? 'bg-accent-soft text-accent'
                            : 'text-muted hover:bg-surface hover:text-ink'
                        }`}
                      >
                        {isLoadingAudio ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Loading voice</span>
                          </>
                        ) : isPlaying ? (
                          <>
                            <Square className="h-3 w-3 fill-current" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>Suno</span>
                          </>
                        )}
                      </button>

                      <span className="text-xs text-muted tabular-nums">
                        {formatTime(msg.timestamp)}
                      </span>
                    </div>
                  </div>
                </article>
              );
            }

            return (
              <article
                key={msg.id}
                className="animate-msg-in flex flex-col items-end gap-1"
              >
                <div className="max-w-[82%] rounded-[20px] rounded-br-md bg-ink px-4 py-3 text-[15px] leading-relaxed text-white sm:max-w-[75%]">
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                </div>
                <div className="flex items-center gap-1.5 px-1 text-xs text-muted tabular-nums">
                  {msg.viaVoice && (
                    <>
                      <Mic className="h-3 w-3 text-accent" aria-hidden="true" />
                      <span>Voice</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{formatTime(msg.timestamp)}</span>
                </div>
              </article>
            );
          })
        )}

        {isThinking && (
          <div className="animate-msg-in flex items-end gap-2.5 sm:gap-3">
            <div className="h-8 w-8 shrink-0 overflow-hidden rounded-xl bg-surface ring-1 ring-line">
              {!avatarFailed ? (
                <img
                  src={ROCKY_PORTRAIT_URL}
                  alt="Rocky"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-accent-soft font-display text-xs font-bold text-accent">
                  R
                </div>
              )}
            </div>
            <div
              className="flex items-center gap-1.5 rounded-[20px] rounded-bl-md border border-line bg-surface px-4 py-3.5"
              aria-label="Rocky jawab likh raha hai"
            >
              <span className="animate-typing-dot-1 h-2 w-2 rounded-full bg-muted" />
              <span className="animate-typing-dot-2 h-2 w-2 rounded-full bg-muted" />
              <span className="animate-typing-dot-3 h-2 w-2 rounded-full bg-muted" />
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="animate-msg-in flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Error band karo"
              className="shrink-0 rounded-lg p-1 text-red-700 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div ref={scrollEndRef} />
      </div>
    </main>
  );
}
