import { collection, doc, type Firestore } from 'firebase/firestore';
import {
  affectedAnimalIds,
  planNewAnimal,
  planRecord,
  planTaskAction,
  timestampIstanbul,
  todayIstanbul,
  type AnimalIdentity,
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
  /** Geri alma için yazılan olaylar (yeniden okuma gerekmez). */
  events: DomainEvent[];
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

  async function closeTask(taskId: string, action: TaskAction): Promise<{ server: Promise<void> }> {
    const task = await readTask(db, tenantId, taskId);
    if (!task) throw new Error(`Görev bulunamadı: ${taskId}`);
    const { now: at } = await clock();
    return { server: applyOps(db, tenantId, planTaskAction(task, action, { userId, now: at })) };
  }

  async function commit(
    drafts: readonly EventDraft[],
    voided: readonly DomainEvent[],
    completeTaskIds: readonly string[] = [],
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
    const plan = planRecord({ ...time, userId, animals }, events, voided, completeTaskIds);
    const server = applyOps(db, tenantId, plan.ops);
    // Hayvan yerelde yoksa görev plan içinde kapanamaz; ayrıca kapatılır.
    const rest = plan.missing.length
      ? await Promise.all(completeTaskIds.map((id) => closeTask(id, { type: 'done' })))
      : [];
    return {
      eventIds: events.map((e) => e.id),
      events,
      warnings: plan.warnings,
      missing: plan.missing,
      server: Promise.all([server, ...rest.map((r) => r.server)]).then(() => undefined),
    };
  }

  async function mustReadEvent(id: string) {
    const event = await readEvent(db, tenantId, id);
    if (!event) throw new Error(`Olay bulunamadı: ${id}`);
    return event;
  }

  return {
    commitRecord: (drafts: readonly EventDraft[], completeTaskIds: readonly string[] = []) =>
      commit(drafts, [], completeTaskIds),
    /** Az önce yazılan kayıtları geri alır. */
    undo: (events: readonly DomainEvent[]) => commit([], events),
    settings: async () => (await clock()).settings,
    voidEvent: async (eventId: string) => commit([], [await mustReadEvent(eventId)]),
    /** Düzeltme: eski olay iptal edilir, yenisi `replacesEventId` ile aynı batch'te yazılır. */
    correctEvent: async (eventId: string, draft: EventDraft) =>
      commit(
        [{ ...draft, replacesEventId: eventId } as EventDraft],
        [await mustReadEvent(eventId)],
      ),
    actOnTask: closeTask,
    /** Elle hayvan ekleme: hayvan, geçmiş kayıtlar, görevler ve özet tek batch'te. */
    async addAnimal(identity: Omit<AnimalIdentity, 'id'>, history: readonly EventDraft[]) {
      const time = await clock();
      const id = doc(collection(db, `tenants/${tenantId}/animals`)).id;
      const events = history.map(
        (d) =>
          ({
            ...d,
            animalIds: [id],
            id: doc(collection(db, `tenants/${tenantId}/events`)).id,
            createdBy: userId,
            createdAt: time.now,
          }) as DomainEvent,
      );
      const ops = planNewAnimal({ ...identity, id }, events, time);
      return { animalId: id, server: applyOps(db, tenantId, ops) };
    },
  };
}
