import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { PriceSchema, type Price, type PriceRecord } from '@suru/domain';
import { countReads, countWrites } from '../firebase/readCounter';

const PAGE = 40;
const prices = (db: Firestore, tenantId: string) => collection(db, `tenants/${tenantId}/prices`);

/** En yeni geçerlilik tarihli 40 fiyat. Canlı dinleyici kurulmaz. */
export async function readPrices(
  db: Firestore,
  tenantId: string,
  size = PAGE,
): Promise<PriceRecord[]> {
  const snap = await getDocs(
    query(prices(db, tenantId), orderBy('validFrom', 'desc'), limit(size)),
  );
  if (!snap.metadata.fromCache) countReads(Math.max(1, snap.size), 'prices');
  return snap.docs.flatMap((d) => {
    const parsed = PriceSchema.safeParse(d.data());
    return parsed.success ? [{ ...parsed.data, id: d.id }] : [];
  });
}

/** Sunucu onayı beklenmez (çevrimdışı); dönen söz reddedilirse uyarı gösterilir. */
export function addPrice(db: Firestore, tenantId: string, price: Price) {
  const ref = doc(prices(db, tenantId));
  countWrites(1, 'prices');
  return { record: { ...price, id: ref.id }, server: setDoc(ref, price) };
}

export function voidPrice(
  db: Firestore,
  tenantId: string,
  id: string,
  by: { voidedAt: string; voidedBy: string },
) {
  countWrites(1, 'prices');
  return updateDoc(doc(prices(db, tenantId), id), by);
}
