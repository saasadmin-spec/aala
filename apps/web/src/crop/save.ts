import { collection, doc, type Firestore } from 'firebase/firestore';
import {
  emptyTransaction,
  planFieldRecord,
  planRawInput,
  planSeasonSave,
  timestampIstanbul,
  todayIstanbul,
  toFieldEvent,
  toTransaction,
  type FieldInput,
  type Parcel,
  type Season,
  type Task,
} from '@suru/domain';
import { applyOps } from '../data/applyOps';
import type { VoiceSource } from '../data/records';

interface Target {
  parcel: Parcel;
  season?: Season;
  tasks: readonly Task[];
  userId: string;
  /** Sezonu yalnızca yönetim günceller (ekim tarihi ve durum). */
  manage: boolean;
}

/** Tarla işini (ve varsa giderini) tek batch'te yazar; ekim kaydı sezonu başlatır. */
export function saveFieldRecord(
  db: Firestore,
  tenantId: string,
  target: Target,
  input: FieldInput,
  voice?: VoiceSource,
) {
  const { parcel, season, tasks, userId, manage } = target;
  const id = (name: string) => doc(collection(db, `tenants/${tenantId}/${name}`)).id;
  const now = timestampIstanbul(new Date());
  const source = voice ? 'voice' : 'manual';
  const rawInputId = voice && id('rawInputs');
  const event = toFieldEvent(input, {
    eventId: id('events'),
    parcelId: parcel.id,
    ...(season && { season }),
    source,
    createdBy: userId,
    createdAt: now,
  });
  if (!event) return undefined;
  const expense = input.cost.trim()
    ? toTransaction(
        {
          ...emptyTransaction(input.date),
          amount: input.cost,
          description: [parcel.name, input.product.trim()].filter(Boolean).join(' · '),
          seasonId: season?.id,
        },
        { id: id('transactions'), createdBy: userId, createdAt: now, source },
      )
    : undefined;
  const ops = planFieldRecord({
    event: { ...event, ...(rawInputId && { rawInputId }) },
    parcel,
    ...(season && { season }),
    tasks,
    ...(expense && { expense }),
  });
  if (voice && rawInputId)
    ops.push(
      planRawInput(rawInputId, voice.trace, voice, {
        userId,
        now,
        today: todayIstanbul(new Date()),
      }),
    );
  const server = applyOps(db, tenantId, ops);
  if (!manage || !season || event.type !== 'sowing' || season.status !== 'planned') return server;
  const started = planSeasonSave(
    { ...season, status: 'active', sowingDate: event.date },
    parcel.name,
    // Bu kayıtla kapanan ekim görevi yeniden açılmasın.
    tasks.map((t) =>
      t.params.type === 'sowing'
        ? { ...t, status: 'done' as const, closedReason: 'user' as const }
        : t,
    ),
    todayIstanbul(new Date()),
    now,
  );
  return Promise.all([server, applyOps(db, tenantId, started.ops)]).then(() => undefined);
}
