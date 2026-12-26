/** Mekanik süt ölçeri: kg okur ve belirli bir yüzde fazla gösterir. Değerler işletme ayarından gelir. */
export interface Meter {
  overReadPct: number;
  densityKgPerL: number;
}

export interface Measurement {
  animalId: string;
  liters: number;
  /** Ölçerde okunan değer (ölçer yoksa boş). */
  kg?: number | undefined;
  /** Dönüşümde kullanılan katsayılar; sonradan değişirse eski kayıt açıklanabilsin. */
  overReadPct?: number | undefined;
  densityKgPerL?: number | undefined;
}

/** Okunan kg → litre: önce fazla gösterme payı düşülür, sonra yoğunluğa bölünür (2 hane). */
export const litresFromKg = (kg: number, meter: Meter): number =>
  Math.round(((kg * (100 - meter.overReadPct)) / 100 / meter.densityKgPerL) * 100) / 100;

/** `liters` alanında gelen ölçer okumasını kg + litreye çevirir; çevrilmişse dokunmaz. */
export const fromReading = (m: Measurement, meter: Meter): Measurement =>
  m.kg !== undefined
    ? m
    : { animalId: m.animalId, kg: m.liters, liters: litresFromKg(m.liters, meter), ...meter };

/** Kaydedilmeden önceki süt ölçümü taslağına ölçer dönüşümünü uygular. Tank toplamı litredir. */
export function applyMeter<D extends { type: string; payload: unknown }>(
  draft: D,
  meter: Meter | undefined,
): D {
  if (!meter || draft.type !== 'milk_session') return draft;
  const payload = draft.payload as { measurements: Measurement[] };
  return {
    ...draft,
    payload: { ...payload, measurements: payload.measurements.map((m) => fromReading(m, meter)) },
  };
}
