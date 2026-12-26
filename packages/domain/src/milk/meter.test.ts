import { describe, expect, it } from 'vitest';
import { applyMeter, fromReading, litresFromKg } from './meter';

const meter = { overReadPct: 3, densityKgPerL: 1.03 };

describe('ölçer dönüşümü', () => {
  it('payı düşüp yoğunluğa böler, 2 haneye yuvarlar', () => {
    expect(litresFromKg(14, meter)).toBe(13.18);
    expect(litresFromKg(9.5, meter)).toBe(8.95);
    expect(litresFromKg(0, meter)).toBe(0);
  });
  it('okumayı kg olarak saklar ve ikinci kez çevirmez', () => {
    const once = fromReading({ animalId: 'a', liters: 14 }, meter);
    expect(once).toEqual({ animalId: 'a', kg: 14, liters: 13.18, ...meter });
    expect(fromReading(once, meter)).toBe(once);
  });
  it('yalnızca inek ölçümüne ve ölçer varsa uygulanır', () => {
    const tank = { type: 'herd_milk_total', payload: { liters: 210 } };
    const session = {
      type: 'milk_session',
      payload: { measurements: [{ animalId: 'a', liters: 14 }] },
    };
    expect(applyMeter(tank, meter)).toBe(tank);
    expect(applyMeter(session, undefined)).toBe(session);
    expect(applyMeter(session, meter).payload.measurements[0]).toMatchObject({
      kg: 14,
      liters: 13.18,
    });
  });
});
