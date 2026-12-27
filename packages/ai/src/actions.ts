import {
  buildAliasIndex,
  DomainEventSchema,
  EVENT_TYPES,
  normalizeEarTag,
  PAYLOADS,
  resolveAnimalRef,
  suggestAnimals,
  type AliasIndex,
  type DomainEvent,
  type EventType,
  type ISODate,
  type SpokenFieldWork,
  type SpokenTransaction,
} from '@suru/domain';
import { reportById, resolveRange, type ReportId, type ReportParams } from '@suru/reports';
import { isRepair, matchEquipment, matchPlan, type KnownEquipment } from './equipment';
import { TOOL_SCHEMAS, type ModelEvent, type ToolCall } from './tools';
import type { z } from 'zod';

/** Kaydedilmemiş olay: kimlik ve damga yazma anında verilir. */
export type VoiceDraft = Omit<DomainEvent, 'id' | 'createdBy' | 'createdAt'>;

export interface KnownAnimal {
  id: string;
  tag?: string | undefined;
  name?: string | undefined;
  aliases?: readonly string[] | undefined;
}

/** Eşlenemeyen hayvan sözü; kullanıcı `candidates` içinden (yoksa tüm sürüden) seçer. */
export interface UnknownRef {
  ref: string;
  candidates: string[];
  /** Sağım ölçümünde bu hayvan için söylenen litre. */
  liters?: number | undefined;
  /** Yoksa hayvan. `plan`: hangi bakımın yapıldığı belli değil. */
  kind?: 'equipment' | 'plan';
}

export interface VoiceItem {
  /** `unknown` boş değilse taslaktaki hayvan listesi eksiktir. */
  draft: VoiceDraft;
  unknown: UnknownRef[];
  /** Eksik ya da geçersiz alanlar; doluysa bu satır kaydedilemez. */
  invalid: string[];
  /** Fotoğraftan net okunamayan satır: kartta vurgulanır. */
  lowConfidence?: boolean;
}

export type VoiceAction =
  | {
      kind: 'record';
      transcript: string;
      items: VoiceItem[];
      unsupported: EventType[];
      /** Ekipman kaydı varsa: kart adları ve bakım planlarını buradan gösterir. */
      equipment?: readonly KnownEquipment[];
    }
  | { kind: 'transaction'; transcript: string; entry: SpokenTransaction }
  | { kind: 'field'; transcript: string; entry: SpokenFieldWork }
  | { kind: 'clarify'; transcript: string; question: string; options: string[] }
  | { kind: 'show_animal'; transcript: string; animalIds: string[] }
  | { kind: 'complete_task'; transcript: string; taskRef: string }
  | { kind: 'correct'; transcript: string; field: string; newValue: string }
  | { kind: 'undo'; transcript: string }
  | { kind: 'show_report'; transcript: string; reportId: ReportId; params: ReportParams }
  /** Danışman sonraki fazda (Faz 14). */
  | { kind: 'not_yet'; transcript: string; feature: 'advisor' }
  | { kind: 'not_understood' };

/** Stok ve tarla kayıtları için sesli eşleme henüz yok. */
const LIVESTOCK = new Set<EventType>(EVENT_TYPES.livestock.filter((t) => t !== 'purchase'));
const EQUIPMENT = new Set<string>(EVENT_TYPES.equipment);
const SUPPORTED = new Set<EventType>([...LIVESTOCK, ...EVENT_TYPES.equipment]);
/** Fotoğraf (defter) yolu yalnızca hayvan kayıtlarını okur. */
export const isSupportedEvent = (type: EventType): boolean => LIVESTOCK.has(type);
export const isEquipmentEvent = (type: string): boolean => EQUIPMENT.has(type);

export function animalIndex(animals: readonly KnownAnimal[]): AliasIndex {
  const idx = buildAliasIndex(
    animals.map((a) => ({ id: a.id, name: a.name, aliases: a.aliases ?? [], active: true })),
  );
  for (const a of animals) if (a.tag) (idx.byShortTag[a.tag] ??= []).push(a.id);
  return idx;
}

function resolve(ref: string, idx: AliasIndex): { id: string } | UnknownRef {
  const r = resolveAnimalRef(ref, idx);
  if (r.kind === 'match') return { id: r.animalId };
  return { ref, candidates: r.kind === 'ambiguous' ? r.animalIds : suggestAnimals(ref, idx) };
}

/** Modelin birleşik ayrıntı nesnesinden yalnızca o olay türünün alanları alınır. */
function payloadFor(type: EventType, raw: Record<string, unknown>): Record<string, unknown> {
  const shape = (PAYLOADS[type] as unknown as z.ZodObject).shape;
  return Object.fromEntries(Object.entries(raw).filter(([k]) => k in shape));
}

export function toItem(
  event: z.infer<typeof ModelEvent>,
  animalRefs: readonly string[],
  idx: AliasIndex,
  source: 'voice' | 'photo' = 'voice',
): VoiceItem {
  const type = event.type as EventType;
  const unknown: UnknownRef[] = [];
  const ids: string[] = [];
  const add = (ref: string, liters?: number) => {
    const r = resolve(ref, idx);
    if ('id' in r) {
      ids.push(r.id);
      return r.id;
    }
    unknown.push(liters === undefined ? r : { ...r, liters });
    return undefined;
  };
  const payload = payloadFor(type, event.payload);

  if (type === 'milk_session') {
    payload.measurements = (event.payload.measurements ?? []).flatMap((m) => {
      const animalId = add(m.animalRef, m.liters);
      return animalId ? [{ animalId, liters: m.liters }] : [];
    });
  } else {
    for (const ref of animalRefs) add(ref);
  }
  if (type === 'treatment') payload.byVet ??= false;
  if (type === 'calving') {
    payload.calves = (event.payload.calves ?? []).map((c, i) => {
      const earTag = c.earTag ? normalizeEarTag(c.earTag) : null;
      return {
        sex: c.sex,
        ...(c.name && { name: c.name }),
        stillborn: c.stillborn ?? false,
        ...(earTag ? { earTag } : { tempId: `tmp-${ids[0] ?? 'x'}-${event.date}-${i}` }),
      };
    });
  }

  const draft = {
    type,
    date: event.date,
    ...(event.time && { time: event.time }),
    ...(ids.length > 0 && { animalIds: [...new Set(ids)] }),
    source,
    payload,
  } as VoiceDraft;
  return { draft, unknown, invalid: invalidFields(draft, unknown) };
}

/** Ekipman kaydı: makine ve bakım adı istemcide deterministik eşlenir; belirsizse sorulur. */
function toEquipmentItem(
  event: z.infer<typeof ModelEvent>,
  list: readonly KnownEquipment[],
  transcript: string,
): VoiceItem {
  const type = event.type as EventType;
  const said = event.equipmentRef?.trim() || transcript;
  const hits = matchEquipment(said, list);
  const equipmentId = hits.length === 1 ? hits[0] : undefined;
  const payload = payloadFor(type, event.payload);
  if (type === 'maintenance_done' || type === 'breakdown')
    payload.description ??= event.payload.notes ?? event.payload.planRef ?? transcript;
  const draft = {
    type,
    date: event.date,
    ...(event.time && { time: event.time }),
    ...(equipmentId && { equipmentId }),
    source: 'voice',
    payload,
  } as VoiceDraft;
  const item: VoiceItem = {
    draft,
    unknown: equipmentId ? [] : [{ kind: 'equipment', ref: said, candidates: hits }],
    invalid: [],
  };
  if (equipmentId) return withPlan(item, event.payload.planRef, list);
  // Makine seçilince bakım adı yeniden sorulur.
  return { ...item, invalid: invalidFields(draft, item.unknown) };
}

/** Makinesi belli kayda bakım planını bağlar; hangisi olduğu belli değilse sorulmasını ister. */
function withPlan(
  item: VoiceItem,
  planRef: string | undefined,
  list: readonly KnownEquipment[],
): VoiceItem {
  const draft = item.draft as VoiceDraft & { equipmentId?: string };
  const equipment = list.find((e) => e.id === draft.equipmentId);
  let next = draft as VoiceDraft;
  let unknown: UnknownRef[] = [];
  if (draft.type === 'maintenance_done' && equipment && !(planRef && isRepair(planRef))) {
    const planId = planRef ? matchPlan(planRef, equipment) : undefined;
    if (planId)
      next = { ...draft, payload: { ...(draft.payload as object), planId } } as VoiceDraft;
    else if (equipment.plans.length > 0)
      unknown = [
        { kind: 'plan', ref: planRef ?? '', candidates: equipment.plans.map((p) => p.id) },
      ];
  }
  return { ...item, draft: next, unknown, invalid: invalidFields(next, unknown) };
}

/** Kullanıcının seçtiği makine ya da bakım (saf). Bakımda boş kimlik "onarım" demektir. */
export function assignEquipment(
  item: VoiceItem,
  id: string,
  list: readonly KnownEquipment[],
): VoiceItem {
  const [first] = item.unknown;
  if (first?.kind === 'equipment') {
    const draft = { ...item.draft, equipmentId: id } as VoiceDraft;
    const { description } = draft.payload as { description?: string };
    return withPlan({ ...item, draft, unknown: [] }, description, list);
  }
  if (first?.kind !== 'plan') return item;
  const draft = (
    id ? { ...item.draft, payload: { ...(item.draft.payload as object), planId: id } } : item.draft
  ) as VoiceDraft;
  return { ...item, draft, unknown: [], invalid: invalidFields(draft, []) };
}

function invalidFields(draft: VoiceDraft, unknown: readonly UnknownRef[]): string[] {
  const pick = unknown.some((u) => u.kind === 'equipment');
  const check = DomainEventSchema.safeParse({
    ...draft,
    ...(pick && { equipmentId: '?' }),
    // Eşlenmemiş hayvan ayrıca bildirilir; burada yalnızca diğer alanlar sınanır.
    ...(unknown.length > 0 && !draft.animalIds && { animalIds: ['?'] }),
    id: 'x',
    createdBy: 'x',
    createdAt: `${draft.date}T00:00:00+03:00`,
  });
  return check.success
    ? []
    : [...new Set(check.error.issues.map((i) => i.path.join('.')))].filter(
        (path) => !(unknown.length > 0 && path.startsWith('payload.measurements')),
      );
}

/** Kullanıcının seçtiği hayvanı ilk eşlenmemiş söze bağlar (saf). */
export function assignAnimal(item: VoiceItem, animalId: string): VoiceItem {
  const [first, ...unknown] = item.unknown;
  if (!first) return item;
  const animalIds = [...new Set([...(item.draft.animalIds ?? []), animalId])];
  let payload = item.draft.payload as Record<string, unknown>;
  if (first.liters !== undefined) {
    const measurements = (payload.measurements ?? []) as { animalId: string; liters: number }[];
    payload = {
      ...payload,
      measurements: [...measurements, { animalId, liters: first.liters }],
    };
  }
  const draft = { ...item.draft, animalIds, payload } as VoiceDraft;
  return { ...item, draft, unknown, invalid: invalidFields(draft, unknown) };
}

/** Okunamayan tarihi kullanıcının girdiğiyle doldurur (saf). */
export function withDate<T extends VoiceItem>(item: T, date: ISODate): T {
  const draft = { ...item.draft, date } as VoiceDraft;
  return { ...item, draft, invalid: invalidFields(draft, item.unknown) };
}

function toAction(
  call: ToolCall,
  idx: AliasIndex,
  today: ISODate,
  equipment: readonly KnownEquipment[],
): VoiceAction {
  const parsed = TOOL_SCHEMAS[call.tool].safeParse(call.args);
  if (!parsed.success) return { kind: 'not_understood' };
  const args = parsed.data as never;
  switch (call.tool) {
    case 'record_events': {
      const { transcript, events } = args as z.infer<typeof TOOL_SCHEMAS.record_events>;
      const unsupported = events.map((e) => e.type as EventType).filter((t) => !SUPPORTED.has(t));
      const items = events
        .filter((e) => SUPPORTED.has(e.type as EventType))
        .map((e) => ({ ...e, date: e.date || today }))
        // Doğum ve yavru atma tek hayvanlıdır: birden fazla söylendiyse ayrı satır olur.
        .flatMap((e) =>
          isEquipmentEvent(e.type)
            ? [toEquipmentItem(e, equipment, transcript)]
            : (e.type === 'calving' || e.type === 'abortion') && e.animalRefs.length > 1
              ? e.animalRefs.map((ref) => toItem(e, [ref], idx))
              : [toItem(e, e.animalRefs, idx)],
        );
      const hasEquipment = items.some((i) => isEquipmentEvent(i.draft.type));
      return { kind: 'record', transcript, items, unsupported, ...(hasEquipment && { equipment }) };
    }
    case 'record_transaction': {
      const { transcript, ...entry } = args as z.infer<typeof TOOL_SCHEMAS.record_transaction>;
      return { kind: 'transaction', transcript, entry: { ...entry, date: entry.date || today } };
    }
    case 'record_field_event': {
      const { transcript, ...entry } = args as z.infer<typeof TOOL_SCHEMAS.record_field_event>;
      return { kind: 'field', transcript, entry: { ...entry, date: entry.date || today } };
    }
    case 'clarify': {
      const a = args as z.infer<typeof TOOL_SCHEMAS.clarify>;
      return {
        kind: 'clarify',
        transcript: a.transcript,
        question: a.question,
        options: a.options ?? [],
      };
    }
    case 'show_animal': {
      const a = args as z.infer<typeof TOOL_SCHEMAS.show_animal>;
      const r = resolve(a.animalRef, idx);
      return {
        kind: 'show_animal',
        transcript: a.transcript,
        animalIds: 'id' in r ? [r.id] : r.candidates,
      };
    }
    case 'complete_task':
    case 'correct_pending':
    case 'undo_last': {
      if (call.tool === 'undo_last')
        return { kind: 'undo', transcript: (args as { transcript: string }).transcript };
      if (call.tool === 'complete_task') {
        const a = args as z.infer<typeof TOOL_SCHEMAS.complete_task>;
        return { kind: 'complete_task', transcript: a.transcript, taskRef: a.taskRef };
      }
      const a = args as z.infer<typeof TOOL_SCHEMAS.correct_pending>;
      return { kind: 'correct', transcript: a.transcript, field: a.field, newValue: a.newValue };
    }
    case 'show_report': {
      const a = args as z.infer<typeof TOOL_SCHEMAS.show_report>;
      return {
        kind: 'show_report',
        transcript: a.transcript,
        reportId: a.reportId,
        params: reportParams(a, idx, today),
      };
    }
    case 'ask_advisor':
      return {
        kind: 'not_yet',
        transcript: (args as { transcript: string }).transcript,
        feature: 'advisor',
      };
  }
}

/** Yalnızca raporun kabul ettiği parametreler. Eşlenemeyen hayvan boş kalır: ekran seçtirir. */
function reportParams(
  call: z.infer<typeof TOOL_SCHEMAS.show_report>,
  idx: AliasIndex,
  today: ISODate,
): ReportParams {
  const accepts = reportById(call.reportId).params;
  const { animalRef, ...span } = call.params ?? {};
  const animal = animalRef ? resolve(animalRef, idx) : undefined;
  const range = resolveRange(span, today);
  return {
    ...(accepts.includes('animalId') && animal && 'id' in animal && { animalId: animal.id }),
    ...(accepts.includes('from') && range),
  };
}

const FIELD_ALIASES: Record<string, string> = {
  animal: 'animal',
  hayvan: 'animal',
  date: 'date',
  tarih: 'date',
  liters: 'liters',
  litre: 'liters',
  kg: 'kg',
  result: 'result',
  score: 'score',
};

/**
 * Sesle düzeltmeyi karta uygular (saf). Hangi satırın kastedildiği belli değilse ya da sonuç
 * geçersizse `null`: tahmin edilmez, kullanıcı elle düzeltir.
 */
export function applyCorrection(
  items: readonly VoiceItem[],
  correction: { field: string; newValue: string },
  animals: readonly KnownAnimal[],
  today: ISODate,
): VoiceItem[] | null {
  const field = FIELD_ALIASES[correction.field.trim().toLowerCase()];
  if (!field) return null;
  const value = correction.newValue.trim();
  const redo = (item: VoiceItem, patch: object): VoiceItem => {
    const draft = { ...item.draft, ...patch } as VoiceDraft;
    return { draft, unknown: item.unknown, invalid: invalidFields(draft, item.unknown) };
  };
  let next: VoiceItem[];

  if (field === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today) return null;
    next = items.map((i) => redo(i, { date: value }));
  } else if (field === 'animal') {
    const found = resolve(value, animalIndex(animals));
    const current = new Set(items.flatMap((i) => i.draft.animalIds ?? []));
    if (!('id' in found) || current.size !== 1) return null;
    next = items.map((item) => {
      if (!item.draft.animalIds) return item;
      const payload = item.draft.payload as { measurements?: object[] };
      return redo(item, {
        animalIds: [found.id],
        ...(payload.measurements && {
          payload: {
            ...payload,
            measurements: payload.measurements.map((m) => ({ ...m, animalId: found.id })),
          },
        }),
      });
    });
  } else {
    const number = Number(value.replace(',', '.'));
    const typed = field === 'result' ? value : number;
    if (field !== 'result' && !Number.isFinite(number)) return null;
    const single = (p: Record<string, unknown>) =>
      field === 'liters' && (p.measurements as unknown[] | undefined)?.length === 1;
    const targets = items.filter((i) => {
      const p = i.draft.payload as Record<string, unknown>;
      return p[field] !== undefined || single(p);
    });
    if (targets.length !== 1) return null;
    next = items.map((item) => {
      if (item !== targets[0]) return item;
      const p = item.draft.payload as Record<string, unknown>;
      const payload = single(p)
        ? {
            ...p,
            measurements: (p.measurements as object[]).map((m) => ({ ...m, liters: number })),
          }
        : { ...p, [field]: typed };
      return redo(item, { payload });
    });
  }
  return next.some((i) => i.invalid.length > 0) ? null : next;
}

/**
 * Model çıktısı → uygulama eylemleri (saf). Hiçbiri veri yazmaz: kayıt her zaman onay kartından
 * geçer (CLAUDE.md ilke 2).
 */
export function toActions(
  calls: readonly ToolCall[],
  animals: readonly KnownAnimal[],
  today: ISODate,
  equipment: readonly KnownEquipment[] = [],
): VoiceAction[] {
  if (calls.length === 0) return [{ kind: 'not_understood' }];
  const idx = animalIndex(animals);
  return calls.map((call) => toAction(call, idx, today, equipment));
}
