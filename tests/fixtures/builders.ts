import {
  addDays,
  deriveShortTag,
  type Animal,
  type AnimalIdentity,
  type DomainEvent,
  type EventPayload,
  type EventType,
  isEventOfType,
  type ISODate,
  type LifecycleStage,
  type ReproStatus,
} from '@suru/domain';

/** Sahte (uydurma) küpe: 'TR' + 8 sabit hane + 4 haneli kısa numara. */
export function fakeEarTag(shortNo: number): string {
  return `TR34010800${String(shortNo).padStart(4, '0')}`;
}

export interface AnimalInput {
  slug: string;
  shortNo: number;
  name?: string;
  aliases?: string[];
  sex: 'female' | 'male';
  birthDate?: ISODate;
  breed?: string;
  damId?: string;
  group?: string;
  active?: boolean;
}

/** Fikstür hayvanlarının küpesi her zaman vardır. */
export type TaggedAnimal = AnimalIdentity & { earTag: string; shortTag: string };

export function makeAnimal(i: AnimalInput): TaggedAnimal {
  const earTag = fakeEarTag(i.shortNo);
  return {
    id: i.slug,
    earTag,
    shortTag: deriveShortTag(earTag),
    ...(i.name !== undefined && { name: i.name }),
    aliases: i.aliases ?? (i.name !== undefined ? [i.name] : []),
    sex: i.sex,
    ...(i.birthDate !== undefined && { birthDate: i.birthDate }),
    ...(i.breed !== undefined && { breed: i.breed }),
    ...(i.damId !== undefined && { damId: i.damId }),
    active: i.active ?? true,
    ...(i.group !== undefined && { group: i.group }),
  };
}

/** Beklenen türetilmiş durum (Faz 03 kural motoru testlerinde karşılaştırılır). */
export interface ExpectedState {
  stage: LifecycleStage;
  closeUp?: boolean;
  repro: ReproStatus;
}

/** `today`'e göre göreli tarih: `d(-62)` = bugünden 62 gün önce. */
export function relativeDates(today: ISODate) {
  return (offset: number): ISODate => addDays(today, offset);
}

export class EventLog {
  readonly events: DomainEvent[] = [];
  private n = 0;
  constructor(private readonly source: DomainEvent['source'] = 'import') {}

  add<T extends EventType>(
    type: T,
    date: ISODate,
    payload: EventPayload<T>,
    target: { animalIds?: string[]; equipmentId?: string; parcelId?: string; seasonId?: string } = {},
    extra: Partial<Pick<DomainEvent, 'voidedAt' | 'voidedBy' | 'replacesEventId' | 'time' | 'id'>> = {},
  ): string {
    this.n += 1;
    const id = extra.id ?? `ev-${String(this.n).padStart(3, '0')}`;
    const event = {
      id,
      type,
      date,
      source: this.source,
      createdBy: 'u-owner',
      createdAt: `${date}T08:00:00+03:00`,
      payload,
      ...target,
      ...extra,
    } as DomainEvent;
    this.events.push(event);
    return id;
  }
}

/** Test yardımcısı: kimlik + beklenen durumdan tam `Animal` kurar (kural motoru değildir; yalnızca fikstür/özet testleri için). */
export function toAnimal(
  identity: AnimalIdentity,
  expected: ExpectedState,
  events: readonly DomainEvent[],
): Animal {
  const treatments = events.filter(isEventOfType('treatment')).filter(
    (e) => e.voidedAt === undefined && e.animalIds?.includes(identity.id) === true,
  );
  const max = (xs: (string | undefined)[]) => xs.filter((x): x is string => x !== undefined).sort().at(-1);
  const milk = max(treatments.map((t) => t.payload.milkWithdrawalUntil));
  const meat = max(treatments.map((t) => t.payload.meatWithdrawalUntil));
  return {
    ...identity,
    stage: expected.stage,
    ...(expected.closeUp !== undefined && { closeUp: expected.closeUp }),
    repro: expected.repro,
    ...(milk !== undefined && { milkWithdrawalUntil: milk }),
    ...(meat !== undefined && { meatWithdrawalUntil: meat }),
    derivedAt: 'fixture',
    recent: [],
  };
}
