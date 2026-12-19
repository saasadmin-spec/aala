/** Ses kaydı yardımcıları (docs/04): saf fonksiyonlar, tarayıcı API'si dışarıdan verilir. */

/** Öncelik sırası: iOS Safari mp4/aac, Android Chrome webm/opus (ikisi de desteklenmeli). */
export const MIME_CANDIDATES = [
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
] as const;

/** Tek kayıt süre sınırı (docs/04: maksimum süre). */
export const MAX_RECORDING_MS = 30_000;

/** Tarayıcının kaydedebildiği ilk biçim; hiçbiri yoksa `undefined` (tarayıcı varsayılanı denenir). */
export function pickMimeType(isSupported: (mime: string) => boolean): string | undefined {
  return MIME_CANDIDATES.find((m) => isSupported(m));
}

export function supportedMimeTypes(isSupported: (mime: string) => boolean): string[] {
  return MIME_CANDIDATES.filter((m) => isSupported(m));
}

/** `m:ss` */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

export function formatSize(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Zaman alanı örneklerinden (0–255, sessizlik 128) 0–1 arası ses şiddeti (RMS, hafif kazanç). */
export function levelFromTimeDomain(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = ((samples[i] ?? 128) - 128) / 128;
    sum += v * v;
  }
  return Math.min(1, Math.sqrt(sum / samples.length) * 3);
}

export interface RecordingInfo {
  mimeType: string;
  durationMs: number;
  sizeBytes: number;
}

export interface EnvironmentInfo {
  secureContext: boolean;
  hasMediaRecorder: boolean;
  hasGetUserMedia: boolean;
  standalone: boolean;
  userAgent: string;
  supported: string[];
}

/** Telefonda denenen sonucu yapıştırılabilir düz metne çevirir (geri bildirim için). */
export function buildReport(env: EnvironmentInfo, rec: RecordingInfo | null): string {
  const lines = [
    `Tarayıcı: ${env.userAgent}`,
    `Güvenli bağlantı (HTTPS): ${env.secureContext ? 'evet' : 'hayır'}`,
    `Ana ekran uygulaması (PWA): ${env.standalone ? 'evet' : 'hayır'}`,
    `MediaRecorder: ${env.hasMediaRecorder ? 'var' : 'yok'}; getUserMedia: ${env.hasGetUserMedia ? 'var' : 'yok'}`,
    `Desteklenen biçimler: ${env.supported.length > 0 ? env.supported.join(', ') : 'hiçbiri'}`,
  ];
  if (rec) {
    lines.push(
      `Kayıt: ${rec.mimeType || 'bilinmiyor'}, ${formatDuration(rec.durationMs)}, ${formatSize(rec.sizeBytes)}`,
    );
  }
  return lines.join('\n');
}

/** Dosya uzantısı: iOS `audio/mp4` → m4a, Android `audio/webm` → webm, `audio/ogg` → ogg. */
export function fileExtension(mimeType: string): string {
  const base = (mimeType.split(';')[0] ?? '').trim().toLowerCase();
  if (base === 'audio/mp4' || base === 'audio/aac' || base === 'audio/x-m4a') return 'm4a';
  if (base === 'audio/webm') return 'webm';
  if (base === 'audio/ogg') return 'ogg';
  return 'bin';
}

/** `kayit-20261219-180001.m4a` (UTC; yalnızca dosya adı, iş verisi değildir). */
export function recordingFileName(mimeType: string, startedAtMs: number): string {
  const stamp = new Date(startedAtMs)
    .toISOString()
    .replace(/\.\d+Z$/, '')
    .replace(/[-:]/g, '')
    .replace('T', '-');
  return `kayit-${stamp}.${fileExtension(mimeType)}`;
}
