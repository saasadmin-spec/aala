import type { Season } from '../schemas/business';

/**
 * Ürün takvimi şablonları: ekimden (yoncada ilk ekimden) itibaren GÜN sayısı.
 * GENEL KABUL, DOĞRULANMAMIŞ: bölgeye, çeşide ve yıla göre ciddi kayar. Kullanıcı her sezonda
 * düzenler. İlaç adı ve doz bilerek yoktur.
 * TODO(uzman): bölge ve ürün bazında ziraat mühendisiyle doğrulanacak.
 */
export const CROPS = ['silage_corn', 'alfalfa', 'wheat', 'barley', 'vetch_mix', 'other'] as const;
export type Crop = (typeof CROPS)[number];

type Step = NonNullable<Season['plan']>[number];
export type TemplateStep = Omit<Step, 'title'> & { key: string };

const step = (key: string, type: Step['type'], day: number): TemplateStep => ({
  id: `${key}-${day}`,
  key,
  type,
  day,
});

export const CROP_TEMPLATES: Record<Crop, readonly TemplateStep[]> = {
  silage_corn: [
    step('sowing', 'sowing', 0),
    step('first_water', 'irrigation', 20),
    step('top_dressing', 'fertilizing', 35),
    step('water', 'irrigation', 45),
    step('water', 'irrigation', 60),
    step('water', 'irrigation', 75),
    step('silage_harvest', 'harvest', 115),
  ],
  alfalfa: [
    step('sowing', 'sowing', 0),
    step('first_cut', 'mowing', 75),
    step('next_cut', 'mowing', 110),
    step('next_cut', 'mowing', 145),
    step('next_cut', 'mowing', 180),
  ],
  wheat: [
    step('sowing', 'sowing', 0),
    step('top_dressing', 'fertilizing', 120),
    step('weed_control', 'spraying', 150),
    step('grain_harvest', 'harvest', 250),
  ],
  barley: [
    step('sowing', 'sowing', 0),
    step('top_dressing', 'fertilizing', 120),
    step('weed_control', 'spraying', 150),
    step('grain_harvest', 'harvest', 230),
  ],
  vetch_mix: [
    step('sowing', 'sowing', 0),
    step('spring_check', 'fertilizing', 140),
    step('forage_cut', 'mowing', 200),
  ],
  other: [step('sowing', 'sowing', 0)],
};
