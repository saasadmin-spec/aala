import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_RECORDING_MS, levelFromTimeDomain, pickMimeType } from '../audio/recorder';

export type StartError = 'denied' | 'unsupported';

/** Tek kayıt: başlat, durdur (ya da süre dolunca kendiliğinden). Ses yalnızca bellekte tutulur. */
export function useRecorder(onClip: (clip: Blob) => void) {
  const [recording, setRecording] = useState(false);
  const [level, setLevel] = useState(0);
  const stopRef = useRef<((keep: boolean) => void) | null>(null);
  const clipRef = useRef(onClip);
  clipRef.current = onClip;

  const start = useCallback(async (): Promise<StartError | undefined> => {
    if (stopRef.current) return undefined;
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia)
      return 'unsupported';
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return 'denied';
    }
    const mimeType = pickMimeType((m) => MediaRecorder.isTypeSupported(m));
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    ctx.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    let frame = 0;
    const meter = () => {
      analyser.getByteTimeDomainData(samples);
      setLevel(levelFromTimeDomain(samples));
      frame = requestAnimationFrame(meter);
    };
    let keep = true;
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      stream.getTracks().forEach((track) => track.stop());
      void ctx.close();
      stopRef.current = null;
      setRecording(false);
      setLevel(0);
      if (keep) clipRef.current(new Blob(chunks, { type: recorder.mimeType || mimeType || '' }));
    };
    stopRef.current = (keepClip) => {
      keep = keepClip;
      if (recorder.state !== 'inactive') recorder.stop();
    };
    const timer = window.setTimeout(() => stopRef.current?.(true), MAX_RECORDING_MS);
    recorder.start();
    setRecording(true);
    meter();
    return undefined;
  }, []);

  const stop = useCallback(() => stopRef.current?.(true), []);
  useEffect(() => () => stopRef.current?.(false), []);
  return { recording, level, start, stop };
}
