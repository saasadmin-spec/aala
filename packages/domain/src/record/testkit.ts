import { addDays } from '../date';
import { deriveState } from '../rules/state';
import { cow, T0 } from '../rules/testkit';
import type { Animal, RecentEvent } from '../schemas/animal';
import type { AnimalRecord } from '../schemas/animalDoc';
import type { DomainEvent } from '../schemas/events';
import { defaultSettings } from '../schemas/settings';
import type { FieldWrite, WriteOp } from './ops';
import type { RecordContext } from './planRecord';

export const NOW = '2026-03-01T08:00:00+03:00';

export function record(recent: RecentEvent[] = [], over: Partial<Animal> = {}): AnimalRecord {
  const identity = cow(over);
  const { state } = deriveState(identity, recent, defaultSettings, T0);
  return { animal: { ...identity, ...state, recent } as Animal, tasks: [] };
}

export const context = (records: AnimalRecord[], dayOffset = 0): RecordContext => ({
  animals: new Map(records.map((r) => [r.animal.id, r])),
  userId: 'u1',
  settings: defaultSettings,
  today: addDays(T0, dayOffset),
  now: NOW,
});

export const event = (
  id: string,
  type: DomainEvent['type'],
  date: string,
  payload: Record<string, unknown> = {},
  animalIds: string[] = [cow().id],
): DomainEvent =>
  ({
    id,
    type,
    date,
    payload,
    animalIds,
    source: 'manual',
    createdBy: 'u1',
    createdAt: NOW,
  }) as DomainEvent;

export const opAt = (ops: readonly WriteOp[], path: string) => ops.find((o) => o.path === path);

export function fieldsOf(op: WriteOp | undefined): Record<string, FieldWrite> {
  if (!op || op.op === 'set') return {};
  return Object.fromEntries(op.fields.map((f) => [f.field.join('.'), f]));
}
