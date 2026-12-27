import { collection, getDocs, limit, query, type Firestore } from 'firebase/firestore';
import { equipmentFromDoc, type EquipmentRecord } from '@suru/domain';
import { countReads } from '../firebase/readCounter';

/** Bir aile işletmesindeki makine sayısı bunun çok altındadır; canlı dinleyici kurulmaz. */
const PAGE = 30;

/** Sesle eşleştirme için kullanımdaki ekipman. */
export async function readKnownEquipment(db: Firestore, tenantId: string) {
  const list = await readEquipmentList(db, tenantId);
  return list
    .filter((r) => r.equipment.active)
    .map(({ equipment: e }) => ({
      id: e.id,
      name: e.name,
      type: e.type,
      aliases: e.aliases,
      plans: e.maintenancePlans.map((p) => ({ id: p.id, title: p.title })),
    }));
}

export async function readEquipmentList(
  db: Firestore,
  tenantId: string,
): Promise<EquipmentRecord[]> {
  const snap = await getDocs(query(collection(db, `tenants/${tenantId}/equipment`), limit(PAGE)));
  if (!snap.metadata.fromCache) countReads(Math.max(1, snap.size), 'equipment');
  return snap.docs
    .map((d) => equipmentFromDoc(d.data()))
    .sort((a, b) => a.equipment.name.localeCompare(b.equipment.name, 'tr'));
}
