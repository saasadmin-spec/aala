import { describe, expect, it } from 'vitest';
import { applyOnboarding } from '@suru/domain';
import { tLine } from './line';
import { tr } from './tr';

describe('tLine', () => {
  it('parametreleri doldurur ve sıklığı Türkçeleştirir', () => {
    expect(tLine({ key: 'summary.milkingMode.on', params: { frequency: 'twice_monthly' } })).toBe(
      'Sağım modu açık. Bireysel süt ölçümü: ayda\u00A02.',
    );
    expect(tLine({ key: 'summary.milkingMode.on', params: { frequency: 'every_milking' } })).toBe(
      'Sağım modu açık. Bireysel süt ölçümü: her sağımda.',
    );
    expect(tLine({ key: 'summary.notification', params: { time: '06:00' } })).toBe(
      'Sabah hatırlatması saat 06:00.',
    );
  });
  it('bilinmeyen anahtar olduğu gibi döner', () => {
    expect(tLine({ key: 'yok.anahtar', params: {} })).toBe('yok.anahtar');
  });
  it("domain'in üretebildiği her özet satırı tr.ts'te karşılığa sahip", () => {
    const answers = [
      {},
      { activity: 'crop' as const },
      {
        activity: 'both' as const,
        production: 'both' as const,
        milkMeasurement: 'electronic_meter' as const,
      },
      { production: 'beef' as const },
      { milkMeasurement: 'tank_only' as const },
      { milkMeasurement: 'mechanical_meter' as const },
    ];
    for (const a of answers) {
      for (const line of applyOnboarding(a, '2026-12-09').summaryLines) {
        expect(line.key in tr, line.key).toBe(true);
      }
    }
  });
});
