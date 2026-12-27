import { planTransaction } from '../finance/transactions';
import { summaryOp, type WriteOp } from '../record/ops';
import {
  LeaseSchema,
  type Lease,
  type Parcel,
  type Season,
  type Transaction,
} from '../schemas/business';
import type { Task, TaskDraft } from '../schemas/task';
import type { ISODate } from '../date';
import { syncTasks } from './tasks';

/**
 * R-LEASE-01: ödenmemiş her kira taksiti için görev. Görevleri bütün üyeler görür, bu yüzden
 * tutar ve mal sahibi parametrelere yazılmaz.
 */
export function leaseTaskDrafts(lease: Lease, parcelNames: string): TaskDraft[] {
  return lease.payments.flatMap((p) =>
    p.paidTxId
      ? []
      : [
          {
            ruleId: 'R-LEASE-01',
            dedupeKey: `R-LEASE-01:${lease.id}:${p.dueDate}`,
            kind: 'action' as const,
            dueDate: p.dueDate,
            leaseId: lease.id,
            parcelId: lease.parcelIds[0]!,
            titleKey: 'task.lease01',
            params: { parcel: parcelNames },
          },
        ],
  );
}

export function planLeaseSave(
  input: Lease,
  parcelNames: string,
  tasks: readonly Task[],
  now: string,
): { lease: Lease; ops: WriteOp[] } {
  const lease = LeaseSchema.parse(JSON.parse(JSON.stringify(input)));
  const sync = syncTasks(tasks, leaseTaskDrafts(lease, parcelNames), now);
  return {
    lease,
    ops: [
      { op: 'set', path: `leases/${lease.id}`, data: { ...lease } },
      ...sync.ops,
      ...(sync.summary.length ? [summaryOp(sync.summary, now)] : []),
    ],
  };
}

/** Taksiti ödendi sayar: gider, kira ve görevler tek batch'te. */
export function planLeasePayment(
  lease: Lease,
  index: number,
  payment: Transaction,
  parcelNames: string,
  tasks: readonly Task[],
  now: string,
): { lease: Lease; ops: WriteOp[] } {
  const next = {
    ...lease,
    payments: lease.payments.map((p, i) => (i === index ? { ...p, paidTxId: payment.id } : p)),
  };
  const saved = planLeaseSave(next, parcelNames, tasks, now);
  return { lease: saved.lease, ops: [...planTransaction(payment).ops, ...saved.ops] };
}

/**
 * Sezona düşen kira: o yıl vadesi gelen taksitlerin parsele alan oranında payı; parselde aynı yıl
 * birden çok sezon varsa sezonlar arasında yine alan oranında bölünür.
 */
export function leaseShare(
  season: Season,
  leases: readonly Lease[],
  parcels: readonly Parcel[],
  seasons: readonly Season[],
): number {
  const area = new Map(parcels.map((p) => [p.id, p.areaDecare]));
  const sameYear = seasons
    .filter((s) => s.parcelId === season.parcelId && s.year === season.year)
    .reduce((sum, s) => sum + s.areaDecare, 0);
  const total = leases.reduce((sum, lease) => {
    if (!lease.parcelIds.includes(season.parcelId)) return sum;
    const leased = lease.parcelIds.reduce((a, id) => a + (area.get(id) ?? 0), 0);
    const due = lease.payments
      .filter((p) => p.dueDate.startsWith(`${season.year}-`))
      .reduce((a, p) => a + p.amount, 0);
    return leased ? sum + (due * (area.get(season.parcelId) ?? 0)) / leased : sum;
  }, 0);
  return sameYear ? (total * season.areaDecare) / sameYear : 0;
}

export const nextPaymentIndex = (lease: Lease, today: ISODate): number => {
  const open = lease.payments
    .map((p, i) => ({ ...p, i }))
    .filter((p) => !p.paidTxId)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  return open.find((p) => p.dueDate >= today)?.i ?? open[0]?.i ?? -1;
};
