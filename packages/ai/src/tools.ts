import { z } from 'zod';
import { EVENT_TYPES, TRANSACTION_CATEGORIES, FIELD_TYPES } from '@suru/domain';
import { RANGE_KEYS, REPORT_IDS, REPORTS } from '@suru/reports';

/**
 * Model → istemci araç şemaları (docs/04). Tek kaynak zod; Gemini işlev bildirimi buradan üretilir.
 * Model `animalId` üretmez: `animalRefs` serbest metindir, eşleme istemcide deterministik yapılır (resolveAnimalRef).
 * K011: her aracın çıktısında `transcript` zorunludur (duyulan/okunan ifade).
 *
 * Spike kapsamı: crop olay türleri yok (modül kapalı pilotlar). TODO(Faz 06): crop ekle.
 */
export const TOOL_EVENT_TYPES = [
  ...EVENT_TYPES.livestock,
  ...EVENT_TYPES.equipment,
  ...EVENT_TYPES.feed,
] as const;

const Date10 = z
  .string()
  .describe('YYYY-MM-DD. Göreli tarihleri bağlamdaki bugüne göre kendin çöz.');

/** Olay ayrıntıları: tüm türlerin alanlarının birleşimi, hepsi isteğe bağlı. Doğrulama domain'de (zod, strict). */
const ModelPayload = z.object({
  measurements: z
    .array(z.object({ animalRef: z.string(), liters: z.number() }))
    .optional()
    .describe('milk_session: hayvan başına litre'),
  milking: z.enum(['morning', 'noon', 'evening', 'day']).optional(),
  liters: z.number().optional().describe('herd_milk_total veya colostrum_given'),
  bull: z.string().optional(),
  strawCode: z.string().optional(),
  technician: z.string().optional(),
  sexed: z.boolean().optional(),
  result: z.enum(['positive', 'negative', 'uncertain']).optional().describe('pregnancy_check'),
  method: z.enum(['ultrasound', 'palpation', 'test']).optional(),
  complaint: z.string().optional().describe('treatment: kullanıcının söylediği şikâyet'),
  drug: z.string().optional().describe('treatment: yalnızca kullanıcının söylediği ilaç adı'),
  byVet: z.boolean().optional(),
  milkWithdrawalUntil: Date10.optional().describe('YALNIZCA kullanıcı bitiş tarihini söylediyse'),
  meatWithdrawalUntil: Date10.optional().describe('YALNIZCA kullanıcı bitiş tarihini söylediyse'),
  vaccine: z.string().optional(),
  score: z.number().optional().describe('body_condition'),
  kg: z.number().optional().describe('weight'),
  cause: z.string().optional(),
  buyer: z.string().optional(),
  seller: z.string().optional(),
  text: z.string().optional().describe('note'),
  notes: z.string().optional(),
  toGroup: z.string().optional(),
  fromGroup: z.string().optional(),
  calves: z
    .array(
      z.object({
        sex: z.enum(['female', 'male']),
        earTag: z.string().optional(),
        name: z.string().optional(),
        stillborn: z.boolean().optional(),
      }),
    )
    .optional(),
  ease: z.enum(['unassisted', 'assisted', 'difficult']).optional(),
  description: z.string().optional(),
  hours: z.number().optional().describe('hour_meter veya maintenance_done: sayaçtaki saat'),
  planRef: z
    .string()
    .optional()
    .describe('maintenance_done: bakımın söylenen adı ("yağlama"); onarımsa "onarım"'),
  item: z.string().optional(),
  quantity: z.number().optional(),
  unit: z.enum(['ton', 'kg', 'bale']).optional(),
  group: z.string().optional(),
});

export const ModelEvent = z.object({
  type: z.enum(TOOL_EVENT_TYPES),
  animalRefs: z
    .array(z.string())
    .describe('Hayvanlar, söylendiği gibi ("Sarıkız", "312"). ID uydurma.'),
  equipmentRef: z
    .string()
    .optional()
    .describe('maintenance_done, breakdown, hour_meter: makine, söylendiği gibi'),
  date: Date10,
  time: z.string().optional().describe('HH:mm, yalnızca söylendiyse'),
  payload: ModelPayload,
});

const T = z.string().describe('Kullanıcının söylediği/yazdığı ifade, olduğu gibi');

export const TOOL_SCHEMAS = {
  record_events: z.object({ transcript: T, events: z.array(ModelEvent).min(1) }),
  show_report: z.object({
    transcript: T,
    reportId: z.enum(REPORT_IDS),
    params: z
      .object({
        range: z
          .enum(RANGE_KEYS)
          .optional()
          .describe('Sözlü aralık ("son iki ay" → last_2_months). Tarih hesaplama.'),
        animalRef: z.string().optional(),
        group: z.string().optional(),
        from: Date10.optional(),
        to: Date10.optional(),
      })
      .optional(),
  }),
  record_transaction: z.object({
    transcript: T,
    direction: z.enum(['income', 'expense']),
    category: z.enum(TRANSACTION_CATEGORIES),
    amount: z.number().optional().describe('TL, yalnızca söylenen toplam tutar. Çarpma yapma.'),
    date: Date10,
    counterparty: z.string().optional(),
    description: z.string().optional(),
    liters: z.number().optional().describe('süt satışında ödenen litre'),
    item: z.string().optional().describe('yem alımında yemin adı'),
    quantity: z.number().optional(),
    unit: z.enum(['kg', 'ton']).optional(),
  }),
  record_field_event: z.object({
    transcript: T,
    action: z.enum(FIELD_TYPES),
    parcel: z.string().describe('tarlanın söylenen adı; söylenmediyse boş'),
    date: Date10,
    product: z.string().optional().describe('gübre/ilaç adı, hasat ürünü, hizmet'),
    quantity: z.number().optional().describe('toplam miktar; çarpma yapma'),
    unit: z.enum(['kg', 'bag', 'liter', 'bale', 'ton']).optional(),
    baleKg: z.number().optional().describe('yalnızca söylendiyse bir balyanın kg ağırlığı'),
    preHarvestDays: z.number().int().optional().describe('yalnızca söylenen bekleme süresi'),
    cost: z.number().optional().describe('TL, yalnızca söylenen toplam tutar'),
  }),
  show_animal: z.object({ transcript: T, animalRef: z.string() }),
  ask_advisor: z.object({
    transcript: T,
    question: z.string(),
    topic: z.enum(['health', 'feeding', 'repro', 'finance', 'equipment', 'crop']),
  }),
  complete_task: z.object({ transcript: T, taskRef: z.string() }),
  correct_pending: z.object({ transcript: T, field: z.string(), newValue: z.string() }),
  undo_last: z.object({ transcript: T }),
  clarify: z.object({
    transcript: T,
    question: z.string(),
    options: z.array(z.string()).optional(),
  }),
} as const;

export type ToolName = keyof typeof TOOL_SCHEMAS;
export const TOOL_NAMES = Object.keys(TOOL_SCHEMAS) as ToolName[];

export const TOOL_DESCRIPTIONS: Record<ToolName, string> = {
  record_events: 'Bir veya daha fazla olay kaydet (sağım, tohumlama, kuruya ayırma, tedavi…).',
  show_report: [
    'Bir rapor aç veya bir soruyu raporla yanıtla (ör. bu ay kaç inek doğuracak). reportId:',
    ...REPORTS.map((r) => `${r.id}: ${r.description}`),
  ].join('\n'),
  record_transaction:
    'Para hareketi kaydet: gider ("mazot aldık 3.500 lira") ya da gelir (mandıra süt ödemesi, hayvan satışı).',
  record_field_event:
    'Tarla işi kaydet: toprak işleme, ekim, gübreleme, ilaçlama, sulama, biçim, hasat, hizmet alımı.',
  show_animal: 'Bir hayvanın kartını aç.',
  ask_advisor:
    'Sağlık, besleme vb. danışma sorusu. İlaç dozu, teşhis veya arınma süresi söyleme; yalnızca soruyu ilet.',
  complete_task: 'Bugün kartındaki bir görevi tamamlandı say.',
  correct_pending: 'Onay bekleyen kartı düzelt.',
  undo_last: 'Son kaydı geri al.',
  clarify:
    'Belirsizlikte (hayvan birden fazla olabilir, eksik bilgi) tek bir kısa soru sor. Tahmin yürütme.',
};

export interface ToolCall {
  tool: ToolName;
  args: Record<string, unknown>;
}

const STRIP = new Set([
  '$schema',
  'additionalProperties',
  'pattern',
  'format',
  'minimum',
  'maximum',
]);

/** zod → Gemini'nin kabul ettiği OpenAPI alt kümesi. */
function clean(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(clean);
  if (node !== null && typeof node === 'object') {
    return Object.fromEntries(
      Object.entries(node as Record<string, unknown>)
        .filter(([k]) => !STRIP.has(k))
        .map(([k, v]) => [k, clean(v)]),
    );
  }
  return node;
}

export interface FunctionDeclaration {
  name: string;
  description: string;
  parameters: unknown;
}

export function declare<K extends string>(
  schemas: Record<K, z.ZodType>,
  descriptions: Record<K, string>,
): FunctionDeclaration[] {
  return (Object.keys(schemas) as K[]).map((name) => ({
    name,
    description: descriptions[name],
    parameters: clean(z.toJSONSchema(schemas[name], { target: 'openapi-3.0' })),
  }));
}

export const functionDeclarations = (): FunctionDeclaration[] =>
  declare(TOOL_SCHEMAS, TOOL_DESCRIPTIONS);
