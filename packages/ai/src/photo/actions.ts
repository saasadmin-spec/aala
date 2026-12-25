import { ISODateSchema, PhotoDraftSchema, type EventType, type PhotoDraft } from '@suru/domain';
import {
  animalIndex,
  isSupportedEvent,
  toItem,
  type KnownAnimal,
  type VoiceItem,
} from '../actions';
import { PHOTO_SCHEMAS, type PhotoCall } from './tools';
import type { z } from 'zod';

export type PhotoAction =
  /** Küpe istemcide `checkEarTag` ile denetlenir (kayıtlı mı, biçim doğru mu). */
  | { kind: 'ear_tag'; earTag: string; confidence: 'high' | 'low'; name?: string | undefined }
  | { kind: 'draft'; draft: PhotoDraft; lowConfidence: string[] }
  | { kind: 'health' }
  | { kind: 'notebook'; rows: VoiceItem[]; unsupported: EventType[] }
  | { kind: 'unreadable' };

/** Boş metin ve geçersiz sayıları atar; model bilmediği alanı böyle döndürebilir. */
function tidy<T extends object>(fields: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(fields).filter(([, v]) =>
      typeof v === 'string' ? v.trim() !== '' : typeof v === 'number' ? v > 0 : v !== undefined,
    ),
  ) as Partial<T>;
}

function invoice(a: z.infer<typeof PHOTO_SCHEMAS.read_invoice>): PhotoAction {
  const low = new Set(a.lowConfidence ?? []);
  const date = ISODateSchema.safeParse(a.date);
  // Geçersiz tarih atılır ve kullanıcıya sorulur.
  if (a.date && !date.success) low.add('date');
  const head = tidy({ supplier: a.supplier, total: a.total, vat: a.vat });
  if (head.vat !== undefined && head.total !== undefined && head.vat > head.total) {
    delete head.vat;
    low.add('vat');
  }
  const draft = PhotoDraftSchema.safeParse({
    kind: 'invoice',
    ...head,
    ...(date.success && { date: date.data }),
    lines: a.lines.filter((l) => l.name.trim()).map((l) => tidy(l)),
  });
  return draft.success
    ? { kind: 'draft', draft: draft.data, lowConfidence: [...low] }
    : { kind: 'unreadable' };
}

function notebook(
  a: z.infer<typeof PHOTO_SCHEMAS.read_notebook>,
  animals: readonly KnownAnimal[],
): PhotoAction {
  const idx = animalIndex(animals);
  const usable = a.rows.filter((r) => isSupportedEvent(r.event.type as EventType));
  const rows = usable.map(({ event, confidence }) => ({
    // Tarih okunamadıysa boş kalır ve satır geçersiz görünür: bugün varsayılmaz.
    ...toItem({ ...event, date: event.date ?? '' }, event.animalRefs, idx, 'photo'),
    lowConfidence: confidence === 'low',
  }));
  return rows.length
    ? {
        kind: 'notebook',
        rows,
        unsupported: a.rows
          .map((r) => r.event.type as EventType)
          .filter((t) => !isSupportedEvent(t)),
      }
    : { kind: 'unreadable' };
}

/** Model çıktısı → uygulama eylemi (saf). Hiçbiri veri yazmaz; her biri onaydan geçer. */
export function toPhotoAction(
  calls: readonly PhotoCall[],
  animals: readonly KnownAnimal[],
): PhotoAction {
  const call = calls[0];
  if (!call) return { kind: 'unreadable' };
  const parsed = PHOTO_SCHEMAS[call.tool].safeParse(call.args);
  if (!parsed.success) return { kind: 'unreadable' };
  const args = parsed.data as never;
  switch (call.tool) {
    case 'read_ear_tag': {
      const a = args as z.infer<typeof PHOTO_SCHEMAS.read_ear_tag>;
      const name = a.spokenName?.trim();
      return {
        kind: 'ear_tag',
        earTag: a.earTag,
        confidence: a.confidence,
        ...(name && { name }),
      };
    }
    case 'read_invoice':
      return invoice(args);
    case 'read_equipment_plate': {
      const { lowConfidence, ...fields } = args as z.infer<
        typeof PHOTO_SCHEMAS.read_equipment_plate
      >;
      const read = tidy(fields);
      if (Object.keys(read).length === 0) return { kind: 'unreadable' };
      return {
        kind: 'draft',
        draft: PhotoDraftSchema.parse({ kind: 'equipment', ...read }),
        lowConfidence: lowConfidence ?? [],
      };
    }
    case 'health_photo':
      return { kind: 'health' };
    case 'read_notebook':
      return notebook(args, animals);
    case 'unreadable':
      return { kind: 'unreadable' };
  }
}
