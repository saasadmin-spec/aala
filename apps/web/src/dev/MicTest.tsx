import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BigButton } from '../components/BigButton';
import { MicButton, type MicState } from '../components/MicButton';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import {
  MAX_RECORDING_MS,
  buildReport,
  formatDuration,
  formatSize,
  levelFromTimeDomain,
  recordingFileName,
  pickMimeType,
  supportedMimeTypes,
  type EnvironmentInfo,
  type RecordingInfo,
} from '../audio/recorder';

interface Clip {
  id: number;
  url: string;
  blob: Blob;
  info: RecordingInfo;
}

interface Session {
  recorder: MediaRecorder;
  stream: MediaStream;
  ctx: AudioContext;
  raf: number;
  timer: number;
  chunks: Blob[];
  startedAt: number;
  mime: string | undefined;
}

type AudioContextCtor = typeof AudioContext;

function readEnvironment(): EnvironmentInfo {
  const hasMediaRecorder = typeof MediaRecorder !== 'undefined';
  const isSupported = (m: string): boolean => hasMediaRecorder && MediaRecorder.isTypeSupported(m);
  return {
    secureContext: window.isSecureContext,
    hasMediaRecorder,
    hasGetUserMedia: typeof navigator.mediaDevices?.getUserMedia === 'function',
    standalone:
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    userAgent: navigator.userAgent,
    supported: supportedMimeTypes(isSupported),
  };
}

/**
 * Mikrofon ve kayıt biçimi denemesi (/dev/mikrofon). iOS Safari (mp4/aac) ve Android Chrome (webm/opus)
 * gerçek cihazda denenir; kayıt hiçbir yere gönderilmez, yalnızca bu sayfada oynatılır (KVKK).
 */
export function MicTest() {
  const env = useMemo(readEnvironment, []);
  const [state, setState] = useState<MicState>('idle');
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<TrKey | null>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [copied, setCopied] = useState<number | 'env' | null>(null);
  const session = useRef<Session | null>(null);
  const clipsRef = useRef<Clip[]>([]);
  clipsRef.current = clips;

  const teardown = useCallback((s: Session) => {
    cancelAnimationFrame(s.raf);
    window.clearTimeout(s.timer);
    s.stream.getTracks().forEach((tr) => tr.stop());
    void s.ctx.close();
  }, []);

  const stop = useCallback(() => {
    const s = session.current;
    if (!s || s.recorder.state === 'inactive') return;
    setState('processing');
    s.recorder.stop();
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (!env.secureContext) return setError('micTest.error.insecure');
    if (!env.hasMediaRecorder || !env.hasGetUserMedia) return setError('micTest.error.unsupported');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      return setError(
        e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'micTest.error.denied'
          : 'micTest.error.failed',
      );
    }
    try {
      const mime = pickMimeType((m) => MediaRecorder.isTypeSupported(m));
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const Ctor: AudioContextCtor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: AudioContextCtor }).webkitAudioContext;
      const ctx = new Ctor();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      const s: Session = {
        recorder,
        stream,
        ctx,
        raf: 0,
        timer: 0,
        chunks: [],
        startedAt: Date.now(),
        mime,
      };
      const tick = () => {
        analyser.getByteTimeDomainData(samples);
        setLevel(levelFromTimeDomain(samples));
        s.raf = requestAnimationFrame(tick);
      };
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) s.chunks.push(ev.data);
      };
      recorder.onstop = () => {
        teardown(s);
        const type = recorder.mimeType || s.mime || '';
        const blob = new Blob(s.chunks, { type });
        const info: RecordingInfo = {
          mimeType: type,
          durationMs: Date.now() - s.startedAt,
          sizeBytes: blob.size,
        };
        session.current = null;
        setLevel(0);
        setState('idle');
        setClips((c) => [{ id: s.startedAt, url: URL.createObjectURL(blob), blob, info }, ...c]);
      };
      session.current = s;
      recorder.start();
      s.timer = window.setTimeout(stop, MAX_RECORDING_MS);
      s.raf = requestAnimationFrame(tick);
      setState('listening');
    } catch {
      stream.getTracks().forEach((tr) => tr.stop());
      setError('micTest.error.failed');
    }
  }, [env, stop, teardown]);

  useEffect(
    () => () => {
      const s = session.current;
      if (s) {
        s.recorder.onstop = null;
        if (s.recorder.state !== 'inactive') s.recorder.stop();
        teardown(s);
      }
      clipsRef.current.forEach((c) => URL.revokeObjectURL(c.url));
    },
    [teardown],
  );

  const copy = async (text: string, key: number | 'env') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
    } catch {
      setCopied(null);
    }
  };

  /** Paylaşım menüsü (iOS/Android: Dosyalara kaydet, AirDrop, e-posta); yoksa indirme bağlantısı. */
  const save = async (c: Clip) => {
    const name = recordingFileName(c.info.mimeType, c.id);
    const file = new File([c.blob], name, { type: c.blob.type });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = c.url;
    a.download = name;
    a.click();
  };

  const yesNo = (v: boolean) => t(v ? 'micTest.yes' : 'micTest.no');
  const rows: [TrKey, string][] = [
    ['micTest.env.secure', yesNo(env.secureContext)],
    ['micTest.env.standalone', yesNo(env.standalone)],
    ['micTest.env.recorder', yesNo(env.hasMediaRecorder && env.hasGetUserMedia)],
    [
      'micTest.env.formats',
      env.supported.length > 0 ? env.supported.join(', ') : t('micTest.none'),
    ],
  ];

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-8 p-gutter">
      <header className="flex flex-col gap-2">
        <Link to="/ayarlar" className="t-title min-h-touch underline">
          {t('settings.back')}
        </Link>
        <h1 className="t-display">{t('micTest.title')}</h1>
        <p className="t-body text-steel-text">{t('micTest.intro')}</p>
      </header>

      <section className="flex flex-col items-center gap-4">
        <MicButton state={state} level={level} onPress={state === 'listening' ? stop : start} />
        {state === 'listening' && <p className="t-meta text-steel-text">{t('micTest.stopHint')}</p>}
        {error && (
          <p role="alert" className="t-body text-center text-alarm">
            {t(error)}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="mt-env">
        <h2 id="mt-env" className="t-title">
          {t('micTest.env.title')}
        </h2>
        <dl className="flex flex-col">
          {rows.map(([key, value]) => (
            <div key={key} className="flex justify-between gap-4 border-b border-line py-2">
              <dt className="t-meta text-steel-text">{t(key)}</dt>
              <dd className="t-body text-right">{value}</dd>
            </div>
          ))}
        </dl>
        <BigButton variant="secondary" onClick={() => void copy(buildReport(env, null), 'env')}>
          {copied === 'env' ? t('micTest.copied') : t('micTest.copyEnv')}
        </BigButton>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="mt-clips">
        <h2 id="mt-clips" className="t-title">
          {t('micTest.recordings')}
        </h2>
        {clips.length === 0 && <p className="t-body text-steel-text">{t('micTest.empty')}</p>}
        <ul className="flex flex-col gap-4">
          {clips.map((c) => (
            <li key={c.id} className="flex flex-col gap-3 rounded-row bg-surface p-4">
              <p className="t-body">
                {t('micTest.clip', {
                  type: c.info.mimeType || '?',
                  duration: formatDuration(c.info.durationMs),
                  size: formatSize(c.info.sizeBytes),
                })}
              </p>
              <audio controls src={c.url} className="w-full" />
              <BigButton variant="secondary" onClick={() => void save(c)}>
                {t('micTest.save')}
              </BigButton>
              <BigButton
                variant="secondary"
                onClick={() => void copy(buildReport(env, c.info), c.id)}
              >
                {copied === c.id ? t('micTest.copied') : t('micTest.copy')}
              </BigButton>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
