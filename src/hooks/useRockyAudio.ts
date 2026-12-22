import {useCallback, useEffect, useRef, useState} from 'react';
import type {RockyMood, RockyVoice} from '../types';

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binaryStr = atob(base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  const blob = new Blob([bytes], {type: mimeType});
  return URL.createObjectURL(blob);
}

export function useRockyAudio() {
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [loadingAudioMessageId, setLoadingAudioMessageId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());
  const requestIdRef = useRef<number>(0);

  const stopAudio = useCallback(() => {
    requestIdRef.current += 1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setSpeakingMessageId(null);
    setLoadingAudioMessageId(null);
  }, []);

  useEffect(() => {
    const cache = cacheRef.current;
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const playMessage = useCallback(
    async (
      messageId: string,
      text: string,
      mood: RockyMood,
      voice: RockyVoice
    ): Promise<void> => {
      setAudioError(null);

      // Toggle off if tapping the currently playing message
      if (speakingMessageId === messageId) {
        stopAudio();
        return;
      }

      stopAudio();
      const myRequestId = requestIdRef.current;
      const cacheKey = `${messageId}:${voice}:${mood}`;

      try {
        let blobUrl = cacheRef.current.get(cacheKey);
        if (!blobUrl) {
          setLoadingAudioMessageId(messageId);
          const response = await fetch('/api/tts', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({text, mood, voice}),
          });

          if (myRequestId !== requestIdRef.current) {
            return;
          }

          if (!response.ok) {
            const errData = (await response.json().catch(() => ({}))) as {error?: string};
            throw new Error(errData.error || 'Voice generate nahi ho paayi.');
          }

          const data = (await response.json()) as {
            audioBase64?: string;
            mimeType?: string;
          };

          if (!data.audioBase64) {
            throw new Error('Audio data khali aaya.');
          }

          blobUrl = base64ToBlobUrl(data.audioBase64, data.mimeType || 'audio/wav');
          cacheRef.current.set(cacheKey, blobUrl);
        }

        if (myRequestId !== requestIdRef.current) {
          return;
        }

        setLoadingAudioMessageId(null);
        const audio = new Audio(blobUrl);
        audioRef.current = audio;

        audio.onended = () => {
          if (myRequestId === requestIdRef.current) {
            setSpeakingMessageId(null);
            audioRef.current = null;
          }
        };

        audio.onerror = () => {
          if (myRequestId === requestIdRef.current) {
            setSpeakingMessageId(null);
            audioRef.current = null;
            setAudioError('Audio play nahi ho paaya, dubara tap karo.');
          }
        };

        setSpeakingMessageId(messageId);
        await audio.play();
      } catch (err) {
        if (myRequestId !== requestIdRef.current) {
          return;
        }
        setLoadingAudioMessageId(null);
        setSpeakingMessageId(null);
        const msg = err instanceof Error ? err.message : 'Rocky ki awaaz play nahi hui.';
        setAudioError(msg);
      }
    },
    [speakingMessageId, stopAudio]
  );

  const clearAudioError = useCallback(() => setAudioError(null), []);

  return {
    speakingMessageId,
    loadingAudioMessageId,
    audioError,
    isSpeaking: speakingMessageId !== null,
    playMessage,
    stopAudio,
    clearAudioError,
  };
}
