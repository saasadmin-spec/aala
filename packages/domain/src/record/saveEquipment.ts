import { EquipmentSchema, type Equipment } from '../schemas/business';
import { equipmentToDoc, type EquipmentRecord } from '../schemas/equipmentDoc';
import { summaryOp, type FieldWrite, type WriteOp } from './ops';
import type { PlanClock } from './replanAnimal';
import { replanEquipment } from './replanEquipment';

/** Kullanıcının düzenlediği alanlar; `recent`, `tasks` ve sayaç kayıtlardan gelir. */
const EDITABLE = [
  'type',
  'name',
  'aliases',
  'brand',
  'model',
  'serialNo',
  'installDate',
  'active',
  'maintenancePlans',
] as const;

/**
 * Ekipman ekleme ve düzenleme (plan dahil): doküman, görevler ve özet tek batch'te (saf).
 * `previous` yoksa yeni ekipmandır.
 */
export function planEquipmentSave(
  previous: EquipmentRecord | undefined,
  input: Equipment,
  clock: PlanClock,
): { ops: WriteOp[]; next: EquipmentRecord } {
  // Boş bırakılan alan (`undefined`) Firestore'da tüm batch'i düşürür.
  const equipment = EquipmentSchema.parse(JSON.parse(JSON.stringify(input)));
  const hourMeter = previous?.equipment.hourMeter;
  const record: EquipmentRecord = {
    equipment: { ...equipment, ...(hourMeter && { hourMeter }) },
    recent: previous?.recent ?? [],
    tasks: previous?.tasks ?? [],
  };
  const plan = replanEquipment(record, {}, clock);
  const path = `equipment/${equipment.id}`;
  const tasks = plan.ops.filter((o) => o.path !== path);

  let main: WriteOp;
  if (!previous) main = { op: 'set', path, data: equipmentToDoc(plan.next) };
  else {
    const edits: FieldWrite[] = EDITABLE.map((key) =>
      plan.next.equipment[key] === undefined
        ? { field: [key], remove: true }
        : { field: [key], value: plan.next.equipment[key] },
    );
    const replanned = plan.ops.find((o) => o.path === path);
    main = {
      op: 'update',
      path,
      fields: [...edits, ...(replanned?.op === 'update' ? replanned.fields : [])],
    };
  }
  const summary = plan.summary.length > 0 ? [summaryOp(plan.summary, clock.now)] : [];
  return { ops: [main, ...tasks, ...summary], next: plan.next };
}
