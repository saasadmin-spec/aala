import { summaryOp, type WriteOp } from '../record/ops';
import { ParcelSchema, type Parcel } from '../schemas/business';

/** Aktif parsellerin özetteki kısa listesi: sesle eşleştirme için. */
export const parcelIndex = (parcels: readonly Parcel[]) =>
  parcels.filter((p) => p.active).map(({ id, name, aliases }) => ({ id, name, aliases }));

/** Parsel ekleme/düzenleme: doküman ve özet tek batch'te (saf). */
export function planParcelSave(
  others: readonly Parcel[],
  input: Parcel,
  now: string,
): { parcel: Parcel; ops: WriteOp[] } {
  // Boş bırakılan alan (`undefined`) Firestore'da tüm batch'i düşürür.
  const parcel = ParcelSchema.parse(JSON.parse(JSON.stringify(input)));
  const all = [...others.filter((p) => p.id !== parcel.id), parcel];
  return {
    parcel,
    ops: [
      { op: 'set', path: `parcels/${parcel.id}`, data: { ...parcel } },
      summaryOp([{ field: ['parcels'], value: parcelIndex(all) }], now),
    ],
  };
}
