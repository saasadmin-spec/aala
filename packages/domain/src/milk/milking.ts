import { z } from 'zod';

/**
 * Sağım seansı (K021): adlandırılmış, sıralı değil. 2 sağımlı işletme sabah/akşam,
 * 3 sağımlı işletme sabah/öğlen/akşam kullanır; `day` seanssız gün toplamıdır.
 * Ad saklanır, böylece sağım sayısı sonradan değişse de eski kayıtların anlamı bozulmaz.
 */
export const MILKING_SLOTS = ['morning', 'noon', 'evening', 'day'] as const;
export const MilkingSlotSchema = z.enum(MILKING_SLOTS);
export type MilkingSlot = z.infer<typeof MilkingSlotSchema>;

/** Gün içi sıra (delta karşılaştırması için). `day` sıralı değildir. */
const ORDER = ['morning', 'noon', 'evening'] as const;

/** İşletmenin sağım sayısına göre seçilebilir seanslar (arayüz bu listeyi gösterir). */
export function allowedMilkings(milkingsPerDay: 2 | 3): readonly MilkingSlot[] {
  return milkingsPerDay === 3
    ? ['morning', 'noon', 'evening', 'day']
    : ['morning', 'evening', 'day'];
}

/** Yeni kayıt için geçerlilik. Mevcut kayıtlar (ör. sağım sayısı 3→2 inince `noon`) geçerli kalır. */
export function isValidMilking(milking: MilkingSlot, milkingsPerDay: 2 | 3): boolean {
  return allowedMilkings(milkingsPerDay).includes(milking);
}

/** Gün içi sıra farkı: negatif ise a, b'den önce. Biri `day` ise karşılaştırılamaz (null). */
export function compareMilkings(a: MilkingSlot, b: MilkingSlot): number | null {
  if (a === 'day' || b === 'day') return null;
  return ORDER.indexOf(a) - ORDER.indexOf(b);
}
