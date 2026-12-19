import { describe, expect, it } from 'vitest';
import {
  buildReport,
  fileExtension,
  formatDuration,
  formatSize,
  levelFromTimeDomain,
  pickMimeType,
  recordingFileName,
  supportedMimeTypes,
  type EnvironmentInfo,
} from './recorder';

describe('pickMimeType', () => {
  it('iOS Safari: yalnızca mp4/aac varsa onu seçer', () => {
    const ios = (m: string) => m.startsWith('audio/mp4');
    expect(pickMimeType(ios)).toBe('audio/mp4;codecs=mp4a.40.2');
  });

  it('Android Chrome: mp4 yoksa webm/opus seçer', () => {
    const android = (m: string) => m.startsWith('audio/webm') || m.startsWith('audio/ogg');
    expect(pickMimeType(android)).toBe('audio/webm;codecs=opus');
  });

  it('hiçbiri desteklenmiyorsa undefined (tarayıcı varsayılanı)', () => {
    expect(pickMimeType(() => false)).toBeUndefined();
    expect(supportedMimeTypes(() => false)).toEqual([]);
  });

  it('desteklenenleri öncelik sırasıyla listeler', () => {
    expect(supportedMimeTypes((m) => m === 'audio/webm' || m === 'audio/mp4')).toEqual([
      'audio/mp4',
      'audio/webm',
    ]);
  });
});

describe('biçimleme', () => {
  it('süre m:ss; sınır değerleri', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(59_400)).toBe('0:59');
    expect(formatDuration(59_600)).toBe('1:00');
    expect(formatDuration(30_000)).toBe('0:30');
    expect(formatDuration(-5)).toBe('0:00');
  });

  it('boyut KB/MB', () => {
    expect(formatSize(2048)).toBe('2.0 KB');
    expect(formatSize(5 * 1024 * 1024)).toBe('5.00 MB');
  });
});

describe('levelFromTimeDomain', () => {
  it('sessizlik 0, boş dizi 0', () => {
    expect(levelFromTimeDomain(new Uint8Array(64).fill(128))).toBe(0);
    expect(levelFromTimeDomain([])).toBe(0);
  });

  it('tam genlik 1e sınırlanır, orta genlik arada', () => {
    expect(levelFromTimeDomain(new Uint8Array(64).fill(255))).toBe(1);
    const mid = levelFromTimeDomain(new Uint8Array(64).fill(128 + 20));
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});

describe('buildReport', () => {
  const env: EnvironmentInfo = {
    secureContext: true,
    hasMediaRecorder: true,
    hasGetUserMedia: true,
    standalone: false,
    userAgent: 'UA',
    supported: ['audio/mp4'],
  };

  it('kayıtlı ve kayıtsız rapor', () => {
    expect(buildReport(env, null)).not.toContain('Kayıt:');
    const text = buildReport(env, { mimeType: 'audio/mp4', durationMs: 4200, sizeBytes: 51_200 });
    expect(text).toContain('Kayıt: audio/mp4, 0:04, 50.0 KB');
    expect(text).toContain('Güvenli bağlantı (HTTPS): evet');
  });

  it('desteklenen biçim yoksa açıkça yazar', () => {
    expect(buildReport({ ...env, supported: [] }, null)).toContain('hiçbiri');
  });
});

describe('fileExtension / recordingFileName', () => {
  it('mime türünden uzantı seçer (codecs eki yok sayılır)', () => {
    expect(fileExtension('audio/mp4;codecs=mp4a.40.2')).toBe('m4a');
    expect(fileExtension('audio/webm;codecs=opus')).toBe('webm');
    expect(fileExtension('audio/ogg')).toBe('ogg');
    expect(fileExtension('')).toBe('bin');
  });
  it('dosya adı zaman damgası ve uzantı içerir', () => {
    expect(recordingFileName('audio/mp4', Date.UTC(2026, 11, 19, 18, 0, 1, 500))).toBe(
      'kayit-20261219-180001.m4a',
    );
  });
});
