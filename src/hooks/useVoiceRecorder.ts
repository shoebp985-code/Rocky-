import {useCallback, useEffect, useRef, useState} from 'react';

export interface RecordingResult {
  audioBase64: string;
  mimeType: string;
  durationSec: number;
}

function getSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') {
    return 'audio/webm';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Audio read failed'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Audio conversion failed'));
    reader.readAsDataURL(blob);
  });
}

export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [levels, setLevels] = useState<number[]>([0.18, 0.25, 0.35, 0.25, 0.18]);
  const [micError, setMicError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const startedAtRef = useRef<number>(0);
  const cancelFlagRef = useRef<boolean>(false);
  const stopResolveRef = useRef<((res: RecordingResult | null) => void) | null>(null);

  const cleanupResources = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setIsRecording(false);
    setDurationSec(0);
    setLevels([0.18, 0.25, 0.35, 0.25, 0.18]);
  }, []);

  useEffect(() => {
    return () => {
      cancelFlagRef.current = true;
      cleanupResources();
    };
  }, [cleanupResources]);

  const startRecording = useCallback(async (): Promise<boolean> => {
    setMicError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('Is browser mein microphone support nahi hai yaar.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;

      const mimeType = getSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, {mimeType})
        : new MediaRecorder(stream);

      chunksRef.current = [];
      cancelFlagRef.current = false;
      startedAtRef.current = Date.now();
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelFlagRef.current;
        const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blobs = [...chunksRef.current];
        chunksRef.current = [];

        const resolveFn = stopResolveRef.current;
        stopResolveRef.current = null;
        cleanupResources();

        if (wasCancelled || blobs.length === 0) {
          resolveFn?.(null);
          return;
        }

        try {
          const audioBlob = new Blob(blobs, {type: finalMime});
          if (audioBlob.size < 400) {
            setMicError('Awaaz bahut chhoti thi bhai, thoda aur bolo.');
            resolveFn?.(null);
            return;
          }
          const audioBase64 = await blobToBase64(audioBlob);
          resolveFn?.({
            audioBase64,
            mimeType: finalMime,
            durationSec: elapsed,
          });
        } catch {
          setMicError('Recording process nahi ho paayi, dubara try karo.');
          resolveFn?.(null);
        }
      };

      // Live audio level meter using Web Audio API
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (AudioContextCtor) {
        try {
          const audioCtx = new AudioContextCtor();
          audioCtxRef.current = audioCtx;
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          const updateLevels = () => {
            if (!mediaRecorderRef.current) return;
            analyser.getByteFrequencyData(dataArray);
            const bucketSize = Math.max(1, Math.floor(dataArray.length / 5));
            const nextLevels: number[] = [];
            for (let i = 0; i < 5; i++) {
              let sum = 0;
              for (let j = 0; j < bucketSize; j++) {
                sum += dataArray[i * bucketSize + j] || 0;
              }
              const avg = sum / bucketSize / 255;
              nextLevels.push(Math.min(1, Math.max(0.18, avg * 1.65)));
            }
            setLevels(nextLevels);
            rafRef.current = requestAnimationFrame(updateLevels);
          };
          rafRef.current = requestAnimationFrame(updateLevels);
        } catch {
          // Graceful fallback without visualizer
        }
      }

      recorder.start();
      setIsRecording(true);
      setDurationSec(0);

      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAtRef.current) / 1000);
        setDurationSec(secs);
      }, 250);

      return true;
    } catch (err) {
      cleanupResources();
      const name = (err as {name?: string})?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setMicError('Mic permission denied hai — browser settings mein allow karo bhai.');
      } else if (name === 'NotFoundError') {
        setMicError('Koi microphone nahi mila. Mic connect karke try karo.');
      } else {
        setMicError('Mic start nahi ho paaya. Ek baar aur try karo.');
      }
      return false;
    }
  }, [cleanupResources]);

  const stopRecording = useCallback((): Promise<RecordingResult | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      return Promise.resolve(null);
    }
    cancelFlagRef.current = false;
    return new Promise((resolve) => {
      stopResolveRef.current = resolve;
      try {
        recorder.stop();
      } catch {
        cleanupResources();
        resolve(null);
      }
    });
  }, [cleanupResources]);

  const cancelRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    cancelFlagRef.current = true;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupResources();
      }
    } else {
      cleanupResources();
    }
  }, [cleanupResources]);

  const clearMicError = useCallback(() => setMicError(null), []);

  return {
    isRecording,
    durationSec,
    levels,
    micError,
    startRecording,
    stopRecording,
    cancelRecording,
    clearMicError,
  };
}
