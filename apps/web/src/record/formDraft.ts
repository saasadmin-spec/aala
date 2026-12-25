import { DomainEventSchema, normalizeEarTag, type EventType } from '@suru/domain';
import type { EventDraft } from '../data/records';

export const FORM_EVENT_TYPES = [
  'heat_observed',
  'insemination',
  'pregnancy_check',
  'calving',
  'dry_off',
  'treatment',
  'weight',
  'weaning',
  'group_move',
  'note',
  'sale',
  'death',
] as const satisfies readonly EventType[];
export type FormEventType = (typeof FORM_EVENT_TYPES)[number];

export interface RecordFields {
  animalId: string;
  type: FormEventType;
  date: string;
  result: 'positive' | 'negative' | 'uncertain';
  complaint: string;
  drug: string;
  byVet: boolean;
  milkUntil: string;
  meatUntil: string;
  kg: string;
  text: string;
  group: string;
  calfSex: 'female' | 'male';
  calfTag: string;
  calfName: string;
  stillborn: boolean;
}

export const emptyRecord = (today: string): RecordFields => ({
  animalId: '',
  type: 'heat_observed',
  date: today,
  result: 'positive',
  complaint: '',
  drug: '',
  byVet: false,
  milkUntil: '',
  meatUntil: '',
  kg: '',
  text: '',
  group: '',
  calfSex: 'female',
  calfTag: '',
  calfName: '',
  stillborn: false,
});

export type DraftResult =
  { draft: EventDraft } | { error: 'animal' | 'required' | 'earTag' | 'withdrawal' };

function payloadOf(f: RecordFields): object | 'required' | 'earTag' {
  switch (f.type) {
    case 'pregnancy_check':
      return { result: f.result };
    case 'treatment':
      if (!f.complaint.trim()) return 'required';
      return {
        complaint: f.complaint.trim(),
        ...(f.drug.trim() && { drug: f.drug.trim() }),
        byVet: f.byVet,
        // Kullanıcının girdiği tarihler; uygulama süre önermez (ilke 7).
        ...(f.milkUntil && { milkWithdrawalUntil: f.milkUntil }),
        ...(f.meatUntil && { meatWithdrawalUntil: f.meatUntil }),
      };
    case 'weight': {
      const kg = Number(f.kg.replace(',', '.'));
      return kg > 0 ? { kg } : 'required';
    }
    case 'note':
      return f.text.trim() ? { text: f.text.trim() } : 'required';
    case 'group_move':
      return f.group.trim() ? { toGroup: f.group.trim() } : 'required';
    case 'calving': {
      const earTag = f.calfTag.trim() ? normalizeEarTag(f.calfTag) : undefined;
      if (earTag === null) return 'earTag';
      return {
        calves: [
          {
            sex: f.calfSex,
            ...(earTag ? { earTag } : { tempId: `tmp-${f.animalId}-${f.date}` }),
            ...(f.calfName.trim() && { name: f.calfName.trim() }),
            stillborn: f.stillborn,
          },
        ],
      };
    }
    default:
      return {};
  }
}

/** Form alanlarından olay taslağı (saf). Onay kartına gider, doğrudan yazılmaz. */
export function toDraft(f: RecordFields): DraftResult {
  if (!f.animalId) return { error: 'animal' };
  if (!f.date) return { error: 'required' };
  const payload = payloadOf(f);
  if (typeof payload === 'string') return { error: payload };
  if (f.type === 'treatment' && [f.milkUntil, f.meatUntil].some((d) => d && d < f.date))
    return { error: 'withdrawal' };
  const draft = {
    type: f.type,
    date: f.date,
    animalIds: [f.animalId],
    source: 'manual',
    payload,
  } as EventDraft;
  const ok = DomainEventSchema.safeParse({
    ...draft,
    id: 'x',
    createdBy: 'x',
    createdAt: `${f.date}T00:00:00+03:00`,
  }).success;
  return ok ? { draft } : { error: 'required' };
}
