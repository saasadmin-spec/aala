import { collection, doc, type Firestore } from 'firebase/firestore';
import {
  affectedAnimalIds,
  planRecord,
  planTaskAction,
  timestampIstanbul,
  todayIstanbul,
  type AnimalRecord,
  type DomainEvent,
  type RecordPlan,
  type Settings,
  type TaskAction,
} from '@suru/domain';
import { applyOps } from './applyOps';
import { readAnimal, readEvent, readSettings, readTask } from './reads';

/** Onay kartından gelen kayıt: kimlik ve yazan bilgisi burada eklenir. */
export type EventDraft = Omit<DomainEvent, 'id' | 'createdBy' | 'createdAt'>;

export interface RecordDeps {
  db: Firestore;
  tenantId: string;
  userId: string;
  now?: () => Date;
}

export interface Committed {
  eventIds: string[];
  warnings: RecordPlan['warnings'];
  missing: string[];
  /**
   * Sunucu onayı. Çevrimdışıyken beklemede kalır. Reddedilirse çağıran kullanıcıya göstermeli (K005).
   */
  server: Promise<void>;
}

export function createRecordService({ db, tenantId, userId, now = () => new Date() }: RecordDeps) {
  let settings: Promise<Settings> | undefined;
  const clock = async () => {
    settings ??= readSettings(db, tenantId);
    const at = now();
    return { settings: await settings, today: todayIstanbul(at), now: timestampIstanbul(at) };
  };

  async function readAnimals(ids: string[]) {
    const records = await Promise.all(ids.map((id) => readAnimal(db, tenantId, id)));
    return new Map(records.flatMap((r): [string, AnimalRecord][] => (r ? [[r.animal.id, r]] : [])));
  }

  async function commit(
    drafts: readonly EventDraft[],
    voided: readonly DomainEvent[],
  ): Promise<Committed> {
    const time = await clock();
    const events = drafts.map(
      (d) =>
        ({
          ...d,
          id: doc(collection(db, `tenants/${tenantId}/events`)).id,
          createdBy: userId,
          createdAt: time.now,
        }) as DomainEvent,
    );
    const animals = await readAnimals(affectedAnimalIds(events, voided));
    const plan = planRecord({ ...time, userId, animals }, events, voided);
    return {
      eventIds: events.map((e) => e.id),
      warnings: plan.warnings,
      missing: plan.missing,
      server: applyOps(db, tenantId, plan.ops),
    };
  }

  async function mustReadEvent(id: string) {
    const event = await readEvent(db, tenantId, id);
    if (!event) throw new Error(`Olay bulunamadı: ${id}`);
    return event;
  }

  return {
    commitRecord: (drafts: readonly EventDraft[]) => commit(drafts, []),
    voidEvent: async (eventId: string) => commit([], [await mustReadEvent(eventId)]),
    /** Düzeltme: eski olay iptal edilir, yenisi `replacesEventId` ile aynı batch'te yazılır. */
    correctEvent: async (eventId: string, draft: EventDraft) =>
      commit(
        [{ ...draft, replacesEventId: eventId } as EventDraft],
        [await mustReadEvent(eventId)],
      ),
    async actOnTask(taskId: string, action: TaskAction): Promise<{ server: Promise<void> }> {
      const task = await readTask(db, tenantId, taskId);
      if (!task) throw new Error(`Görev bulunamadı: ${taskId}`);
      const { now: at } = await clock();
      return { server: applyOps(db, tenantId, planTaskAction(task, action, { userId, now: at })) };
    },
  };
}
