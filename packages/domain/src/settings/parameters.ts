import { defaultSettings, SETTING_RANGES, type Settings } from '../schemas/settings';

/**
 * Parametre ekranında değiştirilebilen ayarlar. Sağım saatleri burada yoktur: işletme profili
 * yeniden kaydedildiğinde oradaki cevaplardan yazılır.
 */
export const PARAMETER_GROUPS = {
  milk: ['meterOverReadPct', 'milkDensityKgPerL'],
  youngstock: ['weaningAgeDays', 'colostrumHours', 'heiferBreedingAgeMonths'],
  breeding: [
    'gestationDays',
    'estrusCycleDays',
    'pregnancyCheckDays',
    'voluntaryWaitingDays',
    'noHeatAlertDays',
    'dryOffBeforeCalving',
    'closeUpBeforeCalving',
    'freshCowCheckDays',
  ],
} as const;

export type ParameterGroup = keyof typeof PARAMETER_GROUPS;
export type ParameterKey = (typeof PARAMETER_GROUPS)[ParameterGroup][number];

const RANGES: Record<ParameterKey, readonly [number, number]> = {
  ...SETTING_RANGES,
  meterOverReadPct: [0, 20],
  milkDensityKgPerL: [1, 1.1],
};

const DECIMAL = new Set<ParameterKey>(['meterOverReadPct', 'milkDensityKgPerL', 'colostrumHours']);

export const parameterRange = (key: ParameterKey) => ({
  min: RANGES[key][0],
  max: RANGES[key][1],
  fallback: defaultSettings[key],
});

export interface ParameterChange {
  key: ParameterKey;
  from: number;
  to: number;
}

export interface ParameterPlan {
  changes: ParameterChange[];
  /** Aralık dışı, tam sayı olması gereken ya da boş alanlar. */
  invalid: ParameterKey[];
}

/** Ekrandaki metinleri doğrular ve değişenleri çıkarır. Virgül ondalık ayırıcıdır. */
export function planParameterChange(
  current: Settings,
  edits: Partial<Record<ParameterKey, string>>,
): ParameterPlan {
  const changes: ParameterChange[] = [];
  const invalid: ParameterKey[] = [];
  for (const [key, text] of Object.entries(edits) as [ParameterKey, string][]) {
    const value = Number(text.trim().replace(',', '.'));
    const [min, max] = RANGES[key];
    const whole = DECIMAL.has(key) || Number.isInteger(value);
    if (!text.trim() || !Number.isFinite(value) || value < min || value > max || !whole)
      invalid.push(key);
    else if (value !== current[key]) changes.push({ key, from: current[key], to: value });
  }
  return { changes, invalid };
}
