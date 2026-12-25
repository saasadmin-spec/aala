import { AnimalIdentitySchema, normalizeEarTag, type AnimalIdentity } from '@suru/domain';
import type { EventDraft } from '../data/records';

export interface NewAnimalFields {
  earTag: string;
  name: string;
  sex: 'female' | 'male';
  birthDate: string;
  group: string;
  lastCalving: string;
  lastInsemination: string;
  pregnant: boolean;
  checkDate: string;
}

export const emptyAnimal: NewAnimalFields = {
  earTag: '',
  name: '',
  sex: 'female',
  birthDate: '',
  group: '',
  lastCalving: '',
  lastInsemination: '',
  pregnant: false,
  checkDate: '',
};

export type NewAnimalError = 'earTag' | 'identity' | 'future' | 'checkDate';

export type NewAnimalResult =
  { identity: Omit<AnimalIdentity, 'id'>; history: EventDraft[] } | { error: NewAnimalError };

/** Hayvan ekleme formu → kimlik ve geçmiş kayıtlar (saf). Küpe ya da ad zorunlu. */
export function toNewAnimal(f: NewAnimalFields, today: string): NewAnimalResult {
  const earTag = f.earTag.trim() ? normalizeEarTag(f.earTag) : undefined;
  if (earTag === null) return { error: 'earTag' };
  const name = f.name.trim();
  if (!earTag && !name) return { error: 'identity' };

  const female = f.sex === 'female';
  const calving = female ? f.lastCalving : '';
  const insemination = female ? f.lastInsemination : '';
  const check = female && f.pregnant ? f.checkDate || today : '';
  if ([f.birthDate, calving, insemination, check].some((d) => d && d > today))
    return { error: 'future' };
  // Gebelik tohumlama tarihinden hesaplanır.
  if (check && (!insemination || check < insemination)) return { error: 'checkDate' };

  const identity: Omit<AnimalIdentity, 'id'> = {
    ...(earTag && { earTag, shortTag: earTag.slice(-4) }),
    ...(name && { name }),
    aliases: [],
    sex: f.sex,
    ...(f.birthDate && { birthDate: f.birthDate }),
    ...(f.group.trim() && { group: f.group.trim() }),
    active: true,
  };
  if (!AnimalIdentitySchema.safeParse({ ...identity, id: 'x' }).success)
    return { error: 'identity' };

  const event = (type: string, date: string, payload: object) =>
    ({ type, date, payload, source: 'manual' }) as EventDraft;
  return {
    identity,
    history: [
      ...(calving ? [event('calving', calving, { calves: [] })] : []),
      ...(insemination ? [event('insemination', insemination, {})] : []),
      ...(check ? [event('pregnancy_check', check, { result: 'positive' })] : []),
    ],
  };
}
