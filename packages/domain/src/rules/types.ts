import type { ISODate } from '../date';
import type { Animal, AnimalIdentity, RecentEvent } from '../schemas/animal';
import type { Settings } from '../schemas/settings';
import type { TaskDraft } from '../schemas/task';

/** Kural motoru sürümü; `derivedAt` içinde tutulur (kurallar değişince artırılır). */
export const RULES_VERSION = 1;

export type WarningCode =
  'missing_birth_date' | 'pregnancy_without_service' | 'heat_while_pregnant' | 'future_event';

/** Veri tutarlılığı notu; kalıcı görev değildir. */
export interface Warning {
  code: WarningCode;
  animalId: string;
  date?: ISODate;
}

export type DerivedState = Pick<
  Animal,
  | 'stage'
  | 'closeUp'
  | 'repro'
  | 'lactationNo'
  | 'lastCalvingDate'
  | 'lastInseminationDate'
  | 'expectedCalvingDate'
  | 'milkWithdrawalUntil'
  | 'meatWithdrawalUntil'
  | 'derivedAt'
  | 'recent'
>;

/** Olay akışından çıkan ara durum; görev kuralları bunu okur. */
export interface Cycle {
  lactations: number;
  lastCalving?: ISODate;
  /** Son doğum/atma sonrası son tohumlama (veya boğa). */
  lastService?: ISODate;
  /** Son tohumlamanın akıbeti. */
  outcome?: 'pending' | 'pregnant' | 'negative' | 'uncertain' | 'returned';
  outcomeDate?: ISODate;
  lastHeat?: ISODate;
  services: number;
  abortion?: ISODate;
  dry: boolean;
  weaned: boolean;
  colostrumGiven: boolean;
  weightKg?: number;
}

export interface RuleContext {
  animal: AnimalIdentity;
  cycle: Cycle;
  state: DerivedState;
  events: readonly RecentEvent[];
  settings: Settings;
  today: ISODate;
}

export type TaskRule = (ctx: RuleContext) => TaskDraft[];
