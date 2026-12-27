import type { ISODate } from '@suru/domain';
import type { EventDraft } from '../data/records';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { amountText } from '../milking/amount';
import { dateLabel } from '../today/dates';

type Payload = Partial<{
  measurements: { animalId: string; liters: number; kg?: number }[];
  liters: number;
  result: string;
  complaint: string;
  drug: string;
  byVet: boolean;
  milkWithdrawalUntil: ISODate;
  meatWithdrawalUntil: ISODate;
  bull: string;
  strawCode: string;
  technician: string;
  kg: number;
  score: number;
  toGroup: string;
  calves: { sex: 'female' | 'male'; name?: string; stillborn?: boolean }[];
  vaccine: string;
  text: string;
  milking: string;
  cause: string;
  buyer: string;
  notes: string;
  description: string;
  hours: number;
}>;

/** Onay kartında gösterilen ayrıntı: yazılacak her alan görünür olmalı. */
export function draftDetail(
  draft: EventDraft,
  animals: ReadonlyMap<string, { name?: string | undefined; tag?: string | undefined }>,
  today: ISODate,
): string {
  const p = draft.payload as Payload;
  const who = (id: string) => animals.get(id)?.name ?? animals.get(id)?.tag ?? '—';
  const num = (n: number) => n.toLocaleString('tr-TR');
  const calves = p.calves?.map((c) =>
    [t(`calf.${c.sex}`), c.name, c.stillborn ? t('detail.stillborn') : undefined]
      .filter(Boolean)
      .join(' '),
  );
  return [
    draft.time,
    draft.type === 'milk_session' &&
      p.milking &&
      `${t('milking.slot')}: ${t(`milking.slot.${p.milking}` as TrKey)}`,
    ...(p.measurements?.map((m) => `${who(m.animalId)} ${amountText(m)}`) ?? []),
    p.liters !== undefined && t('detail.liters', { n: num(p.liters) }),
    p.result && t(`pregnancy.${p.result}` as TrKey),
    p.complaint,
    p.drug && t('detail.drug', { v: p.drug }),
    p.byVet && t('detail.byVet'),
    p.milkWithdrawalUntil &&
      `${t('form.withdrawal.milk')}: ${dateLabel(p.milkWithdrawalUntil, today)}`,
    p.meatWithdrawalUntil &&
      `${t('form.withdrawal.meat')}: ${dateLabel(p.meatWithdrawalUntil, today)}`,
    p.bull && t('detail.bull', { v: p.bull }),
    p.strawCode && t('detail.straw', { v: p.strawCode }),
    p.technician && t('detail.technician', { v: p.technician }),
    p.kg !== undefined && t('detail.kg', { n: num(p.kg) }),
    p.score !== undefined && t('detail.score', { n: num(p.score) }),
    p.toGroup && t('detail.toGroup', { v: p.toGroup }),
    ...(calves ?? []),
    p.vaccine,
    p.text,
    p.cause,
    p.buyer,
    p.notes,
    p.description,
    p.hours !== undefined && t('equipment.event.hours', { hours: num(p.hours) }),
  ]
    .filter(Boolean)
    .join(' · ');
}
