import type { ISODate } from '../date';
import type { Parcel, Season } from '../schemas/business';
import { emptyFieldInput, type FieldInput, type FieldType } from './field';

/** Modelden gelen ham tarla işi; hesap ve eşleme burada yapılır. */
export interface SpokenFieldWork {
  action: FieldType;
  parcel: string;
  date: string;
  product?: string;
  quantity?: number;
  unit?: FieldInput['unit'];
  baleKg?: number;
  preHarvestDays?: number;
  cost?: number;
}

const fold = (text: string) =>
  text
    .toLocaleLowerCase('tr')
    .replace(/[’']\S*/g, '')
    .replace(/\s*tarla\S*/g, '')
    .trim();

/** Ad ya da takma adla tek eşleşen parsel; birden fazla ya da hiç yoksa `undefined`. */
export function matchParcel(parcels: readonly Parcel[], spoken: string): Parcel | undefined {
  const wanted = fold(spoken);
  if (!wanted) return undefined;
  const names = (p: Parcel) => [p.name, ...p.aliases].map(fold).filter(Boolean);
  const active = parcels.filter((p) => p.active);
  const exact = active.filter((p) => names(p).includes(wanted));
  const found = exact.length
    ? exact
    : active.filter((p) => names(p).some((n) => wanted.startsWith(n) || n.startsWith(wanted)));
  return found.length === 1 ? found[0] : undefined;
}

/** Parselin açık sezonu (en yeni yıl). */
export const openSeason = (seasons: readonly Season[], parcelId: string): Season | undefined =>
  seasons
    .filter((s) => s.parcelId === parcelId && s.status !== 'closed')
    .sort((a, b) => b.year - a.year || b.id.localeCompare(a.id))[0];

export function spokenToFieldInput(entry: SpokenFieldWork, today: ISODate): FieldInput {
  const text = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','));
  return {
    ...emptyFieldInput(today),
    type: entry.action,
    date: entry.date && entry.date <= today ? entry.date : today,
    product: entry.product ?? '',
    quantity: text(entry.quantity),
    unit: entry.unit ?? (entry.action === 'harvest' ? 'ton' : 'kg'),
    baleKg: text(entry.baleKg),
    preHarvestDays: text(entry.preHarvestDays),
    cost: text(entry.cost),
  };
}
