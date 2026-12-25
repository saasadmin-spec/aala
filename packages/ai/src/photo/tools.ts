import { z } from 'zod';
import { ModelEvent, declare, type FunctionDeclaration } from '../tools';

/**
 * Fotoğraf → araç şemaları (docs/04). Sesli araçlardan ayrıdır; model yalnızca gördüğünü okur.
 * Sağlık fotoğrafı aracında hiçbir alan yoktur: teşhis ya da açıklama dönemez (ilke 7).
 */
export const PHOTO_KINDS = ['ear_tag', 'invoice', 'equipment', 'health', 'notebook'] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

export const PHOTO_TOOLS = {
  ear_tag: 'read_ear_tag',
  invoice: 'read_invoice',
  equipment: 'read_equipment_plate',
  health: 'health_photo',
  notebook: 'read_notebook',
} as const satisfies Record<PhotoKind, string>;

const Confidence = z.enum(['high', 'low']);
const LowFields = z
  .array(z.string())
  .optional()
  .describe('Emin okunamayan alanların adları, ör. ["total", "date"]');

export const PHOTO_SCHEMAS = {
  read_ear_tag: z.object({
    earTag: z.string().describe('Küpede okunan TR ve rakamlar; uydurma, tamamlama'),
    confidence: Confidence,
    spokenName: z.string().optional().describe('Ses kaydında söylenen hayvan adı, yalın hâlde'),
  }),
  read_invoice: z.object({
    supplier: z.string().optional(),
    date: z.string().optional().describe('YYYY-MM-DD, yalnızca belgede tam yazılıysa'),
    total: z.number().optional().describe('Ödenecek toplam, TL'),
    vat: z.number().optional().describe('KDV tutarı, TL; belgede yazılıysa'),
    lines: z.array(
      z.object({
        name: z.string(),
        quantity: z.number().optional(),
        unit: z.string().optional(),
        amount: z.number().optional(),
      }),
    ),
    lowConfidence: LowFields,
  }),
  read_equipment_plate: z.object({
    brand: z.string().optional(),
    model: z.string().optional(),
    serialNo: z.string().optional(),
    lowConfidence: LowFields,
  }),
  health_photo: z.object({}),
  read_notebook: z.object({
    rows: z.array(
      z.object({
        event: ModelEvent.extend({
          date: z.string().optional().describe('YYYY-MM-DD; yıl ya da gün belli değilse boş bırak'),
        }),
        confidence: Confidence,
      }),
    ),
  }),
  unreadable: z.object({}),
} as const;

export type PhotoToolName = keyof typeof PHOTO_SCHEMAS;
export const PHOTO_TOOL_NAMES = Object.keys(PHOTO_SCHEMAS) as PhotoToolName[];

const DESCRIPTIONS: Record<PhotoToolName, string> = {
  read_ear_tag: 'Hayvan kulak küpesi fotoğrafı.',
  read_invoice: 'Fatura, irsaliye veya fiş.',
  read_equipment_plate: 'Makine veya ekipman etiket plakası.',
  health_photo: 'Hayvanda yara, meme, ayak gibi sağlık görüntüsü. Yorum yapma, teşhis koyma.',
  read_notebook: 'Elle tutulmuş defter veya kayıt sayfası: her satır bir olay.',
  unreadable: 'Fotoğraf bulanık, karanlık ya da bu türlerden biri değil.',
};

export const photoDeclarations = (): FunctionDeclaration[] => declare(PHOTO_SCHEMAS, DESCRIPTIONS);

export interface PhotoCall {
  tool: PhotoToolName;
  args: Record<string, unknown>;
}
