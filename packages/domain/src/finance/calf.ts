/**
 * "Erkek buzağı: besi mi, satış mı". Varsayım yoktur: her girdi kullanıcıdandır, sonuç toplama ve
 * çarpmadır. Ölüm riski, finansman maliyeti ve ahır yeri hesaba katılmaz (ekranda yazar).
 */
export interface CalfInputs {
  /** Bugün satılırsa (TL). */
  sellNow: number;
  days: number;
  dailyFeedCost: number;
  /** Dönem boyunca diğer giderler (TL). */
  otherCost: number;
  saleKg: number;
  pricePerKg: number;
}

export interface CalfComparison {
  fatteningCost: number;
  saleRevenue: number;
  /** Besinin bugün satışa göre farkı (TL). */
  difference: number;
  /** Besinin bugün satışla eşitlendiği canlı kg fiyatı. */
  breakEvenPricePerKg: number;
}

export function compareCalf(i: CalfInputs): CalfComparison | undefined {
  const values = Object.values(i);
  if (values.some((v) => !Number.isFinite(v) || v < 0) || i.days <= 0 || i.saleKg <= 0)
    return undefined;
  const fatteningCost = i.days * i.dailyFeedCost + i.otherCost;
  const saleRevenue = i.saleKg * i.pricePerKg;
  return {
    fatteningCost,
    saleRevenue,
    difference: saleRevenue - fatteningCost - i.sellNow,
    breakEvenPricePerKg: (i.sellNow + fatteningCost) / i.saleKg,
  };
}
