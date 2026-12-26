import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { levelFromTimeDomain, pickMimeType } from '../audio/recorder';
import {
  DEFAULT_SEGMENTER,
  startSegmenter,
  stepSegmenter,
  thresholdOf,
  type SegmenterOptions,
} from '../audio/segmenter';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { silentWav } from './silentWav';

interface Clip {
  id: number;
  url: string;
  seconds: number;
}

const MARGINS = { high: 0.04, normal: DEFAULT_SEGMENTER.margin, low: 0.18 } as const;
type Sensitivity = keyof typeof MARGINS;
const MEDIA_ACTIONS = ['play', 'pause', 'nexttrack', 'previoustrack', 'stop'] as const;
const KEEP_CLIPS = 30;

/**
 * Ahır denemesi (/dev/sagim): sessizlikte bölme, ekranı açık tutma ve kulaklık dokunuşları.
 * Hiçbir ses gönderilmez ya da saklanmaz; parçalar yalnızca bu sayfada dinlenir (KVKK).
 */
export function BarnTest() {
  const [listening, setListening] = useState(false);
  const [sensitivity, setSensitivity] = useState<Sensitivity>('normal');
  const [meter, setMeter] = useState({ level: 0, threshold: 0, floor: 0, speaking: false });
  const [clips, setClips] = useState<Clip[]>([]);
  const [counts, setCounts] = useState({ kept: 0, dropped: 0 });
  const [media, setMedia] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [wake, setWake] = useState<boolean>();
  const [error, setError] = useState<TrKey>();
  const [copied, setCopied] = useState(false);
  const stopRef = useRef<() => void>();
  const starting = useRef(false);
  const options = useRef<SegmenterOptions>(DEFAULT_SEGMENTER);
  options.current = { ...DEFAULT_SEGMENTER, margin: MARGINS[sensitivity] };

  const start = useCallback(async () => {
    // İzin penceresi açıkken ikinci dokunuş ikinci oturum açmasın.
    if (starting.current || stopRef.current) return;
    starting.current = true;
    setError(undefined);
    // Kulaklık dokunuşları yalnızca ses çalan sayfaya gelir; dokunma anında başlatılmalı.
    const silence = new Audio(URL.createObjectURL(silentWav(1)));
    silence.loop = true;
    void silence.play().catch(() => undefined);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      silence.pause();
      starting.current = false;
      setError('micTest.error.failed');
      return;
    }
    setInput(stream.getAudioTracks()[0]?.label ?? '');
    const session = navigator.mediaSession;
    for (const action of MEDIA_ACTIONS)
      try {
        session?.setActionHandler(action, () => {
          setMedia((m) => [...m, action].slice(-12));
          void silence.play().catch(() => undefined);
        });
      } catch {
        // Tarayıcı bu eylemi desteklemiyor.
      }
    let lock: WakeLockSentinel | undefined;
    const keepAwake = async () => {
      try {
        lock = await navigator.wakeLock.request('screen');
        setWake(true);
      } catch {
        setWake(false);
      }
    };
    const visible = () => {
      if (document.visibilityState === 'visible') void keepAwake();
    };
    document.addEventListener('visibilitychange', visible);
    void keepAwake();

    const ctx = new AudioContext();
    void ctx.resume(); // iOS: izin beklemesinden sonra askıda başlayabilir.
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    const mimeType = pickMimeType((m) => MediaRecorder.isTypeSupported(m));

    // Her parça ayrı kayıtçı: konuşma başlamadan kayıt açık olduğu için ilk hece kesilmez.
    const record = () => {
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      const startedAt = performance.now();
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.start();
      return (keep: boolean) => {
        recorder.onstop = () => {
          if (!keep) return;
          const url = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
          const seconds = Math.round((performance.now() - startedAt) / 100) / 10;
          setClips((c) => [{ id: startedAt, url, seconds }, ...c].slice(0, KEEP_CLIPS));
        };
        recorder.stop();
      };
    };
    let end = record();
    let state = startSegmenter(performance.now());
    const timer = window.setInterval(() => {
      analyser.getByteTimeDomainData(samples);
      const level = levelFromTimeDomain(samples);
      const result = stepSegmenter(state, level, performance.now(), options.current);
      state = result.state;
      const threshold = thresholdOf(state, options.current);
      setMeter({
        level,
        threshold,
        floor: state.floor ?? 0,
        speaking: state.lastSpeechAt !== null,
      });
      if (result.action === 'none') return;
      const keep = result.action === 'keep';
      end(keep);
      end = record();
      setCounts((c) => (keep ? { ...c, kept: c.kept + 1 } : { ...c, dropped: c.dropped + 1 }));
    }, 50);

    stopRef.current = () => {
      window.clearInterval(timer);
      end(false);
      stream.getTracks().forEach((track) => track.stop());
      void ctx.close();
      silence.pause();
      URL.revokeObjectURL(silence.src);
      for (const action of MEDIA_ACTIONS)
        try {
          session?.setActionHandler(action, null);
        } catch {
          // desteklenmiyor
        }
      document.removeEventListener('visibilitychange', visible);
      void lock?.release();
      stopRef.current = undefined;
      setListening(false);
    };
    setListening(true);
    starting.current = false;
  }, []);
  useEffect(() => () => stopRef.current?.(), []);

  const report = () =>
    [
      `tarayıcı: ${navigator.userAgent}`,
      `mikrofon: ${input || '?'}`,
      `duyarlılık: ${sensitivity}`,
      `gürültü tabanı: ${meter.floor.toFixed(2)}`,
      `parça: ${counts.kept} tutulan, ${counts.dropped} atılan`,
      `ekran açık tutma: ${wake === undefined ? '?' : wake ? 'var' : 'yok'}`,
      `kulaklık olayları: ${media.join(', ') || 'yok'}`,
    ].join('\n');

  const percent = (v: number) => `${Math.min(100, Math.round(v * 100))}%`;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 p-gutter">
      <header className="flex flex-col gap-2">
        <Link to="/ayarlar" className="t-title min-h-touch underline">
          {t('settings.back')}
        </Link>
        <h1 className="t-display">{t('barn.title')}</h1>
        <p className="t-body text-steel-text">{t('barn.intro')}</p>
      </header>

      <SelectField
        id="barn-sensitivity"
        label={t('barn.sensitivity')}
        value={sensitivity}
        onChange={(v) => setSensitivity(v as Sensitivity)}
        options={(Object.keys(MARGINS) as Sensitivity[]).map((value) => ({
          value,
          label: t(`barn.sensitivity.${value}`),
        }))}
      />
      <BigButton fullWidth onClick={() => (listening ? stopRef.current?.() : void start())}>
        {t(listening ? 'barn.stop' : 'barn.start')}
      </BigButton>
      {error && (
        <p role="alert" className="t-body text-alarm">
          {t(error)}
        </p>
      )}

      {listening && (
        <section className="flex flex-col gap-2">
          <p role="status" className="t-display">
            {t(meter.speaking ? 'barn.hearing' : 'barn.waiting')}
          </p>
          <div aria-hidden className="relative h-6 rounded-full bg-surface">
            <div
              className={`h-full rounded-full ${meter.speaking ? 'bg-pasture' : 'bg-steel'}`}
              style={{ width: percent(meter.level) }}
            />
            <div
              className="absolute top-0 h-full w-1 bg-ink"
              style={{ left: percent(meter.threshold) }}
            />
          </div>
        </section>
      )}

      <section className="flex flex-col gap-1">
        <p className="t-title">{t('barn.counts', counts)}</p>
        {input && <p className="t-meta text-steel-text">{t('barn.input', { name: input })}</p>}
        {wake !== undefined && (
          <p className="t-meta text-steel-text">{t(wake ? 'barn.wake.on' : 'barn.wake.off')}</p>
        )}
        <p className="t-meta text-steel-text">
          {media.length ? t('barn.media', { events: media.join(', ') }) : t('barn.media.none')}
        </p>
      </section>

      <BigButton
        variant="secondary"
        onClick={() => void navigator.clipboard.writeText(report()).then(() => setCopied(true))}
      >
        {t(copied ? 'micTest.copied' : 'barn.copy')}
      </BigButton>

      <ul className="flex flex-col gap-3">
        {clips.map((c) => (
          <li key={c.id} className="flex flex-col gap-2 rounded-row bg-surface p-3">
            <p className="t-meta">{t('barn.clip', { seconds: c.seconds })}</p>
            <audio controls src={c.url} className="w-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}
