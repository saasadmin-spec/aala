import type { TrKey } from '../i18n/tr';

// TODO(Faz 02): LifecycleStage tipi @suru/domain'den gelecek.
export const STAGES = [
  'suckling_calf',
  'weaned_calf',
  'heifer',
  'pregnant_heifer',
  'young_bull',
  'lactating_cow',
  'dry_cow',
] as const;
export type Stage = (typeof STAGES)[number];

export interface StageInfo {
  nameKey: TrKey;
  abbrKey: TrKey;
  /** Tailwind arka plan sınıfı (token'dan). */
  bg: string;
}

export const STAGE_INFO: Record<Stage, StageInfo> = {
  suckling_calf: {
    nameKey: 'stage.suckling_calf',
    abbrKey: 'stage.abbr.suckling_calf',
    bg: 'bg-stage-suckling',
  },
  weaned_calf: {
    nameKey: 'stage.weaned_calf',
    abbrKey: 'stage.abbr.weaned_calf',
    bg: 'bg-stage-weaned',
  },
  heifer: { nameKey: 'stage.heifer', abbrKey: 'stage.abbr.heifer', bg: 'bg-stage-heifer' },
  pregnant_heifer: {
    nameKey: 'stage.pregnant_heifer',
    abbrKey: 'stage.abbr.pregnant_heifer',
    bg: 'bg-stage-preg-heifer',
  },
  young_bull: {
    nameKey: 'stage.young_bull',
    abbrKey: 'stage.abbr.young_bull',
    bg: 'bg-stage-bull',
  },
  lactating_cow: {
    nameKey: 'stage.lactating_cow',
    abbrKey: 'stage.abbr.lactating_cow',
    bg: 'bg-stage-lactating',
  },
  dry_cow: { nameKey: 'stage.dry_cow', abbrKey: 'stage.abbr.dry_cow', bg: 'bg-stage-dry' },
};
