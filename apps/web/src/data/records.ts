import { collection, doc, type Firestore } from 'firebase/firestore';
import {
  affectedAnimalIds,
  affectedEquipmentIds,
  planEquipmentSave,
  type Equipment,
  type EquipmentRecord,
  type Task,
  eventPhotoPath,
  planPhotoDraft,
  type PhotoDraft,
  planBulkAnimals,
  planNewAnimal,
  planRawInput,
  planRecord,
  planTaskAction,
  timestampIstanbul,
  todayIstanbul,
  type AnimalIdentity,
  type AnimalRecord,
  type BulkRow,
  toBulkAnimals,
  type DomainEvent,
  type RecordPlan,
  type RawInputOutcome,
  type TaskAction,
  type VoiceTrace,
  mergeMilkDrafts,
  applyMeter,
} from '@suru/domain';
import { applyOps } from './applyOps';
import {
  readAnimal,
  readDayEvents,
  readEquipment,
  readEvent,
  readTenantSettings,
  readTask,
} from './reads';

/** Sesli kayıtta saklanan iz: kayıtlarla aynı batch'te bir `rawInputs` dokümanı. */
export interface VoiceSource {
  trace: VoiceTrace;
  outcome: RawInputOutcome;
  correctedFields: string[];
}

/** Onay kartından gelen kayıt: kimlik ve yazan bilgisi burada eklenir. */
export type EventDraft = Omit<DomainEvent, 'id' | 'createdBy' | 'createdAt'>;

export interface RecordDeps {
  db: Firestore;
  tenantId: string;
  userId: string;
  now?: () => Date;
  /** Olay fotoğrafını yükleme kuyruğuna koyar (çevrimdışı bekler). */
  upload?: (path: string, image: Blob) => Promise<void>;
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

export function createRecordService(deps: RecordDeps) {
  const { db, tenantId, userId, now = () => new Date(), upload } = deps;
  let tenant: ReturnType<typeof readTenantSettings> | undefined;
  const readTenant = () => (tenant ??= readTenantSettings(db, tenantId));
  const clock = async () => {
    const at = now();
    return {
      settings: (await readTenant()).settings,
      today: todayIstanbul(at),
      now: timestampIstanbul(at),
    };
  };

  async function readAnimals(ids: string[]) {
    const records = await Promise.all(ids.map((id) => readAnimal(db, tenantId, id)));
    return new Map(records.flatMap((r): [string, AnimalRecord][] => (r ? [[r.animal.id, r]] : [])));
  }

  async function readEquipmentMap(ids: string[]) {
    const records = await Promise.all(ids.map((id) => readEquipment(db, tenantId, id)));
    return new Map(
      records.flatMap((r): [string, EquipmentRecord][] => (r ? [[r.equipment.id, r]] : [])),
    );
  }

  async function mustReadTask(taskId: string) {
    const task = await readTask(db, tenantId, taskId);
    if (!task) throw new Error(`Görev bulunamadı: ${taskId}`);
    return task;
  }

  async function writeTaskAction(task: Task, action: TaskAction) {
    const { now: at } = await clock();
    return { server: applyOps(db, tenantId, planTaskAction(task, action, { userId, now: at })) };
  }

  /**
   * Ekipman görevinde "Yapıldı" bakım kaydıdır: sonraki görev ancak böyle üretilir.
   * Arıza görevinde plan yoktur, kayıt onarım sayılır.
   */
  async function actOnTask(taskId: string, action: TaskAction): Promise<{ server: Promise<void> }> {
    const task = await mustReadTask(taskId);
    if (action.type !== 'done' || task.equipmentId === undefined)
      return writeTaskAction(task, action);
    const { planId, plan, equipment } = task.params;
    const draft = {
      type: 'maintenance_done',
      date: (await clock()).today,
      equipmentId: task.equipmentId,
      source: 'manual',
      payload: {
        description: String(plan ?? equipment),
        ...(planId !== undefined && { planId: String(planId) }),
      },
    } as EventDraft;
    return commit([draft], [], [taskId]);
  }

  async function commit(
    drafts: readonly EventDraft[],
    voided: readonly DomainEvent[],
    completeTaskIds: readonly string[] = [],
    voice?: VoiceSource,
    photo?: Blob,
  ): Promise<Committed> {
    const time = await clock();
    const rawInputId = voice && doc(collection(db, `tenants/${tenantId}/rawInputs`)).id;
    const events = drafts.map(
      (d) =>
        ({
          ...d,
          ...(rawInputId && { rawInputId }),
          id: doc(collection(db, `tenants/${tenantId}/events`)).id,
          createdBy: userId,
          createdAt: time.now,
        }) as DomainEvent,
    );
    const first = events[0];
    if (photo && first && upload) {
      first.photos = [eventPhotoPath(tenantId, first.id)];
      await upload(first.photos[0]!, photo);
    }
    const animals = await readAnimals(affectedAnimalIds(events, voided));
    const equipment = await readEquipmentMap(affectedEquipmentIds(events, voided));
    const context = { ...time, userId, animals, equipment };
    const plan = planRecord(context, events, voided, completeTaskIds);
    const trace = voice && planRawInput(rawInputId!, voice.trace, voice, { ...time, userId });
    const server = applyOps(db, tenantId, trace ? [...plan.ops, trace] : plan.ops);
    // Hayvan yerelde yoksa görev plan içinde kapanamaz; ayrıca kapatılır.
    const rest = plan.missing.length
      ? await Promise.all(
          completeTaskIds.map(async (id) =>
            writeTaskAction(await mustReadTask(id), { type: 'done' }),
          ),
        )
      : [];
    return {
      eventIds: events.map((e) => e.id),
      events,
      warnings: plan.warnings,
      missing: plan.missing,
      server: Promise.all([server, ...rest.map((r) => r.server)]).then(() => undefined),
    };
  }

  const MILK_TYPES = new Set(['herd_milk_total', 'milk_session']);

  /** Süt taslakları için günün kaydıyla birleştirme; süt taslağı yoksa okuma yapılmaz. */
  async function mergeMilk(drafts: readonly EventDraft[]) {
    const dates = new Set(
      drafts.filter((d) => MILK_TYPES.has(d.type)).map((d) => d.date as string),
    );
    const days = await Promise.all([...dates].map((date) => readDayEvents(db, tenantId, date)));
    return mergeMilkDrafts(drafts, days.flat());
  }

  /** Aynı gün ve sağımın süt kaydı varsa yenisi onunla birleşir (K030). */
  async function commitMerged(
    drafts: readonly EventDraft[],
    completeTaskIds: readonly string[],
    voice?: VoiceSource,
    photo?: Blob,
  ) {
    // Ölçer okuması (kg) burada litreye çevrilir; yalnızca yeni taslaklar, eski kayıtlar değil.
    const { meter } = drafts.some((d) => d.type === 'milk_session')
      ? await readTenant()
      : { meter: undefined };
    const merged = await mergeMilk(drafts.map((d) => applyMeter(d, meter)));
    return commit(merged.drafts, merged.replaced, completeTaskIds, voice, photo);
  }

  /** Geri alma: yerine geçilmiş süt kaydı yeni kayıt olarak geri yazılır. */
  async function undo(events: readonly DomainEvent[]) {
    const drafts = await Promise.all(
      events.map(async (e) => {
        if (!MILK_TYPES.has(e.type) || !e.replacesEventId) return [];
        const old = await readEvent(db, tenantId, e.replacesEventId);
        if (!old) return [];
        const own = ['id', 'createdAt', 'createdBy', 'voidedAt', 'voidedBy', 'replacesEventId'];
        const rest = Object.fromEntries(Object.entries(old).filter(([k]) => !own.includes(k)));
        return [{ ...rest, replacesEventId: e.id } as unknown as EventDraft];
      }),
    );
    return commit(drafts.flat(), events);
  }

  async function mustReadEvent(id: string) {
    const event = await readEvent(db, tenantId, id);
    if (!event) throw new Error(`Olay bulunamadı: ${id}`);
    return event;
  }

  return {
    commitRecord: (
      drafts: readonly EventDraft[],
      completeTaskIds: readonly string[] = [],
      voice?: VoiceSource,
      photo?: Blob,
    ) => commitMerged(drafts, completeTaskIds, voice, photo),
    /** Onay kartı için: bu taslaklar hangi kayıtların yerine geçecek? */
    replacedBy: async (drafts: readonly EventDraft[]) => (await mergeMilk(drafts)).replaced,
    /** Onaylanan fatura/plaka taslağı ve izi tek batch'te; muhasebeye yazılmaz. */
    async saveDraft(draft: PhotoDraft, source: VoiceSource) {
      const time = await clock();
      const next = (name: string) => doc(collection(db, `tenants/${tenantId}/${name}`)).id;
      const ops = [
        planPhotoDraft(draft, { id: next('drafts'), createdBy: userId, createdAt: time.now }),
        planRawInput(next('rawInputs'), source.trace, source, { ...time, userId }),
      ];
      return { server: applyOps(db, tenantId, ops) };
    },
    /** Onaylanmayan sesli öneri: yalnızca izi yazılır. */
    async rejectVoice(trace: VoiceTrace) {
      const time = await clock();
      const id = doc(collection(db, `tenants/${tenantId}/rawInputs`)).id;
      const op = planRawInput(id, trace, { outcome: 'rejected' }, { ...time, userId });
      return { server: applyOps(db, tenantId, [op]) };
    },
    /** Az önce yazılan kayıtları geri alır. */
    undo,
    settings: async () => (await clock()).settings,
    meter: async () => (await readTenant()).meter,
    voidEvent: async (eventId: string) => commit([], [await mustReadEvent(eventId)]),
    /** Düzeltme: eski olay iptal edilir, yenisi `replacesEventId` ile aynı batch'te yazılır. */
    correctEvent: async (eventId: string, draft: EventDraft, voice?: VoiceSource) =>
      commit(
        [{ ...draft, replacesEventId: eventId } as EventDraft],
        [await mustReadEvent(eventId)],
        [],
        voice,
      ),
    /** Sağım onayı için: günün olayları ve işaretli ineklerin SÜT arınma bitişleri. */
    async milkContext(date: string, flaggedIds: readonly string[]) {
      const [events, animals] = await Promise.all([
        readDayEvents(db, tenantId, date),
        readAnimals([...flaggedIds]),
      ]);
      const milkWithdrawal = new Map(
        [...animals].map(([id, r]) => [id, r.animal.milkWithdrawalUntil]),
      );
      return { events, milkWithdrawal };
    },
    actOnTask,
    /** Ekipman ekleme/düzenleme (bakım planı dahil): doküman, görevler ve özet tek batch'te. */
    async saveEquipment(previous: EquipmentRecord | undefined, equipment: Equipment) {
      const time = await clock();
      const { ops, next } = planEquipmentSave(previous, equipment, time);
      return { record: next, server: applyOps(db, tenantId, ops) };
    },
    newEquipmentId: () => doc(collection(db, `tenants/${tenantId}/equipment`)).id,
    /** Verilen hayvanların tam küpeleri → kimlik (özet yalnızca son 4 haneyi tutar). */
    async earTags(animalIds: string[]): Promise<Record<string, string>> {
      const found = await readAnimals(animalIds);
      return Object.fromEntries(
        [...found.values()].flatMap(({ animal }) =>
          animal.earTag ? [[animal.earTag, animal.id]] : [],
        ),
      );
    },
    /** Fotoğraftan hayvan ekleme: tümü ve izi tek batch'te. Geçersiz satırda hiçbir şey yazılmaz. */
    async addAnimals(
      rows: readonly Omit<BulkRow, 'id'>[],
      knownEarTags: Readonly<Record<string, string>>,
      source?: VoiceSource,
    ) {
      const time = await clock();
      const withIds = rows.map((r) => ({
        ...r,
        id: doc(collection(db, `tenants/${tenantId}/animals`)).id,
      }));
      const result = toBulkAnimals(withIds, knownEarTags, time.today);
      if (!result.ok) throw new Error(`Geçersiz satır: ${result.errors[0]!.error}`);
      const ops = planBulkAnimals(result.animals, time);
      if (source) {
        const id = doc(collection(db, `tenants/${tenantId}/rawInputs`)).id;
        ops.push(planRawInput(id, source.trace, source, { ...time, userId }));
      }
      return { server: applyOps(db, tenantId, ops) };
    },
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
