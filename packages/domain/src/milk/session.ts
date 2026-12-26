import type { DomainEvent, EventOf } from '../schemas/events';
import type { ISODate } from '../date';
import { fromReading, type Measurement, type Meter } from './meter';
import type { LifecycleStage } from '../schemas/primitives';
import { allowedMilkings, type MilkingSlot } from './milking';

/**
 * Sağım oturumu (K008, K021): parça parça gelen ölçümleri birleştirir, aynı gün ve sağımın önceki
 * kaydıyla tek olaya indirir. Saf; hiçbir şeyi kendisi yazmaz.
 */
export interface MilkCow {
  id: string;
  stage: LifecycleStage;
  male?: boolean | undefined;
  /** Yalnızca SÜT arınması (kullanıcı girdisi); et arınması süt notu üretmez. */
  milkWithdrawalUntil?: ISODate | undefined;
}

/** `not_milking`: sağmal görünmüyor (yine kaydedilir). `male`: kaydedilmez. */
export type MilkWarning = 'male' | 'not_milking' | 'withdrawal';

export interface SessionRow extends Measurement {
  /** Bu oturumda yeniden söylendiyse önceki kayıttaki değer. */
  previous?: number;
  /** Bu oturumda söylenmedi; önceki kayıttan geliyor. */
  carried: boolean;
  warnings: MilkWarning[];
}

export interface SessionPlan {
  rows: SessionRow[];
  /** Ölçümü olmayan sağmal inekler. */
  missing: string[];
  totalLiters: number;
  /** Kaydedilecek olay; yeni ölçüm yoksa `undefined` (önceki kayıt olduğu gibi kalır). */
  draft?: {
    type: 'milk_session';
    date: ISODate;
    animalIds: string[];
    payload: EventOf<'milk_session'>['payload'];
    replacesEventId?: string;
  };
}

/** Satırdan yalnızca saklanan alanlar. */
const stored = ({
  animalId,
  liters,
  kg,
  overReadPct,
  densityKgPerL,
}: Measurement): Measurement => ({
  animalId,
  liters,
  ...(kg !== undefined && { kg, overReadPct, densityKgPerL }),
});

/** Sonradan söylenen değer geçerlidir; ilk söylenme sırası korunur. */
export function addMeasurements(
  current: readonly Measurement[],
  incoming: readonly Measurement[],
): Measurement[] {
  const byId = new Map(current.map((m) => [m.animalId, m]));
  for (const m of incoming) byId.set(m.animalId, m);
  return [...byId.values()];
}

export const milkingCowIds = (cows: readonly MilkCow[]): string[] =>
  cows.filter((c) => c.stage === 'lactating_cow').map((c) => c.id);

const slotOf = (milking: MilkingSlot | undefined): MilkingSlot => milking ?? 'day';

/** Aynı gün ve aynı sağımın iptal edilmemiş son kaydı. */
export function findMilkRecord<T extends 'milk_session'>(
  events: readonly DomainEvent[],
  type: T,
  date: ISODate,
  milking: MilkingSlot | undefined,
): EventOf<T> | undefined {
  return events
    .filter((e): e is EventOf<T> => e.type === type && e.date === date && !e.voidedAt)
    .filter((e) => slotOf(e.payload.milking) === slotOf(milking))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .at(-1);
}

export function planMilkSession(input: {
  date: ISODate;
  milking?: MilkingSlot | undefined;
  measurements: readonly Measurement[];
  existing?: EventOf<'milk_session'> | undefined;
  /** Onay listesinde silinenler: önceki kayıttan da çıkarılır. */
  removed?: readonly string[] | undefined;
  cows: readonly MilkCow[];
  /** Verilirse `measurements` değerleri ölçerde okunan kg'dır; önceki kayıt olduğu gibi kalır. */
  meter?: Meter | undefined;
}): SessionPlan {
  const { date, milking, existing, cows, meter } = input;
  const removed = new Set(input.removed);
  const earlier = (existing?.payload.measurements ?? []).filter((m) => !removed.has(m.animalId));
  const byId = new Map(cows.map((c) => [c.id, c]));
  const before = new Map(earlier.map((m) => [m.animalId, m.liters]));
  const spoken = addMeasurements([], input.measurements).map((m) =>
    meter ? fromReading(m, meter) : m,
  );
  const said = new Set(spoken.map((m) => m.animalId));

  const rows = addMeasurements(earlier, spoken).map((m): SessionRow => {
    const cow = byId.get(m.animalId);
    const carried = !said.has(m.animalId);
    const previous = before.get(m.animalId);
    const warnings: MilkWarning[] = [];
    if (cow?.male) warnings.push('male');
    else if (cow && cow.stage !== 'lactating_cow') warnings.push('not_milking');
    if (cow?.milkWithdrawalUntil !== undefined && cow.milkWithdrawalUntil >= date)
      warnings.push('withdrawal');
    return {
      ...m,
      carried,
      ...(!carried && previous !== undefined && previous !== m.liters && { previous }),
      warnings,
    };
  });

  const saved = rows.filter((r) => !r.warnings.includes('male'));
  const measured = new Set(saved.map((r) => r.animalId));
  const changed =
    earlier.length < (existing?.payload.measurements.length ?? 0) ||
    saved.some((r) => !r.carried && before.get(r.animalId) !== r.liters);
  return {
    rows,
    missing: milkingCowIds(cows).filter((id) => !measured.has(id)),
    totalLiters: Math.round(saved.reduce((sum, r) => sum + r.liters, 0) * 100) / 100,
    ...(changed &&
      saved.length > 0 && {
        draft: {
          type: 'milk_session' as const,
          date,
          animalIds: saved.map((r) => r.animalId),
          payload: {
            ...(milking && { milking }),
            measurements: saved.map(stored),
          },
          ...(existing && { replacesEventId: existing.id }),
        },
      }),
  };
}

const minutes = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Şu ana (`HH:MM`) en yakın sağım; saatler işletme ayarından gelir. */
export function suggestMilking(time: string, milkingTimes: readonly string[]): MilkingSlot {
  const slots = allowedMilkings(milkingTimes.length === 3 ? 3 : 2);
  const distance = (other: string) => {
    const d = Math.abs(minutes(time) - minutes(other));
    return Math.min(d, 24 * 60 - d);
  };
  let best = 0;
  milkingTimes.forEach((t, i) => {
    if (distance(t) < distance(milkingTimes[best]!)) best = i;
  });
  return milkingTimes.length ? slots[best]! : 'day';
}

/** O günün iptal edilmemiş son tank toplamı. Tank günde bir kez okunur; sağım ayrımı yoktur. */
export function findHerdTotal(
  events: readonly DomainEvent[],
  date: ISODate,
): EventOf<'herd_milk_total'> | undefined {
  return events
    .filter((e): e is EventOf<'herd_milk_total'> => e.type === 'herd_milk_total')
    .filter((e) => e.date === date && !e.voidedAt)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .at(-1);
}

/**
 * Yeni tank toplamlarının yerine geçeceği kayıtlar (taslak sırası → eski olay). Aynı partide aynı
 * gün birden çok kez geçiyorsa hiçbiri değiştirilmez: hangi değerin kalacağı belli değildir.
 */
export function matchHerdTotals(
  drafts: readonly { type: string; date: ISODate; replacesEventId?: string | undefined }[],
  events: readonly DomainEvent[],
): Map<number, EventOf<'herd_milk_total'>> {
  const totals = drafts.filter((d) => d.type === 'herd_milk_total');
  const matches = new Map<number, EventOf<'herd_milk_total'>>();
  drafts.forEach((d, i) => {
    if (d.type !== 'herd_milk_total' || d.replacesEventId !== undefined) return;
    if (totals.filter((x) => x.date === d.date).length > 1) return;
    const found = findHerdTotal(events, d.date);
    if (found) matches.set(i, found);
  });
  return matches;
}

/**
 * Sağımı söylenmemiş inek ölçümüne kayıt anına en yakın sağımı yazar. Kayıt gününden başka bir güne
 * ait ölçüm tahmin edilmez; kullanıcı onay kartında seçer.
 */
export function assignMilking<D extends { type: string; date: ISODate; payload: unknown }>(
  draft: D,
  recorded: { date: ISODate; time: string; milkingTimes: readonly string[] },
): D {
  if (draft.type !== 'milk_session' || draft.date !== recorded.date) return draft;
  const payload = draft.payload as { milking?: MilkingSlot };
  if (payload.milking) return draft;
  const milking = suggestMilking(recorded.time, recorded.milkingTimes);
  return { ...draft, payload: { ...payload, milking } };
}

interface MilkDraft {
  type: string;
  date: ISODate;
  payload: unknown;
  animalIds?: string[] | undefined;
  replacesEventId?: string | undefined;
}

/**
 * Süt taslaklarını aynı gün ve sağımın kaydıyla birleştirir (K030). Tank toplamı günde tektir, yenisi eskisinin
 * yerine geçer; inek ölçümlerinde yeni değer geçerli, söylenmeyenler korunur. Aynı partide bir inek
 * aynı sağım için iki kez geçiyorsa dokunulmaz: hangi değerin kalacağı belli değildir.
 */
export function mergeMilkDrafts<D extends MilkDraft>(
  drafts: readonly D[],
  events: readonly DomainEvent[],
): { drafts: D[]; replaced: EventOf<'herd_milk_total' | 'milk_session'>[] } {
  type Payload = { milking?: MilkingSlot; measurements: Measurement[] };
  const merged: (D | undefined)[] = [...drafts];
  const replaced: EventOf<'herd_milk_total' | 'milk_session'>[] = [];
  for (const [i, old] of matchHerdTotals(drafts, events)) {
    merged[i] = { ...drafts[i]!, replacesEventId: old.id };
    replaced.push(old);
  }
  // Tank toplamı sağım taşımaz.
  merged.forEach((d, i) => {
    if (d?.type !== 'herd_milk_total') return;
    const payload = { ...(d.payload as { milking?: MilkingSlot }) };
    delete payload.milking;
    merged[i] = { ...d, payload };
  });

  const groups = new Map<string, number[]>();
  drafts.forEach((d, i) => {
    if (d.type !== 'milk_session' || d.replacesEventId !== undefined) return;
    const key = `${d.date}:${slotOf((d.payload as Payload).milking)}`;
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  for (const indexes of groups.values()) {
    const first = drafts[indexes[0]!]!;
    const { milking } = first.payload as Payload;
    const said = indexes.flatMap((i) => (drafts[i]!.payload as Payload).measurements);
    if (new Set(said.map((m) => m.animalId)).size < said.length) continue;
    const old = findMilkRecord(events, 'milk_session', first.date, milking);
    if (!old) continue;
    const measurements = addMeasurements(old.payload.measurements, said);
    merged[indexes[0]!] = {
      ...first,
      animalIds: measurements.map((m) => m.animalId),
      payload: { ...(first.payload as Payload), measurements },
      replacesEventId: old.id,
    };
    for (const i of indexes.slice(1)) merged[i] = undefined;
    replaced.push(old);
  }
  return { drafts: merged.filter((d): d is D => d !== undefined), replaced };
}
