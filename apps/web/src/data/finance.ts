import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type Firestore,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  planRawInput,
  planTransaction,
  planVoidTransaction,
  todayIstanbul,
  TransactionSchema,
  type FinanceMonth,
  type Transaction,
} from '@suru/domain';
import { countReads } from '../firebase/readCounter';
import { applyOps } from './applyOps';
import type { VoiceSource } from './records';
import { readDoc } from './reads';

const transactions = (db: Firestore, tenantId: string) =>
  collection(db, `tenants/${tenantId}/transactions`);

export interface TransactionPage {
  list: Transaction[];
  /** Sonraki sayfa varsa imleç. */
  next?: QueryDocumentSnapshot;
}

/** Tarih aralığındaki işlemler, yeniden eskiye; sayfalı. */
export async function readTransactions(
  db: Firestore,
  tenantId: string,
  range: { from: string; to: string },
  size: number,
  after?: QueryDocumentSnapshot,
): Promise<TransactionPage> {
  const constraints: QueryConstraint[] = [
    where('date', '>=', range.from),
    where('date', '<=', range.to),
    orderBy('date', 'desc'),
    ...(after ? [startAfter(after)] : []),
    limit(size),
  ];
  const snap = await getDocs(query(transactions(db, tenantId), ...constraints));
  if (!snap.metadata.fromCache) countReads(Math.max(1, snap.size), 'transactions');
  return {
    list: snap.docs.flatMap((d) => {
      const parsed = TransactionSchema.safeParse(d.data());
      return parsed.success ? [parsed.data] : [];
    }),
    ...(snap.size === size && { next: snap.docs.at(-1) }),
  };
}

export async function readFinanceMonths(
  db: Firestore,
  tenantId: string,
  months: readonly string[],
): Promise<Record<string, FinanceMonth | undefined>> {
  const docs = await Promise.all(
    months.map((m) => readDoc(db, `tenants/${tenantId}/financeStats/${m}`)),
  );
  return Object.fromEntries(months.map((m, i) => [m, docs[i] as FinanceMonth | undefined]));
}

/** Yem alımında `feed` verilir: olay, stok ve birim fiyat aynı batch'te yazılır. */
export function addTransaction(
  db: Firestore,
  tenantId: string,
  input: Transaction,
  feed?: { id: string; name: string },
  /** Ses ya da fotoğraf önerisinden geliyorsa izi aynı batch'te yazılır. */
  source?: VoiceSource,
) {
  const id = (name: string) => doc(collection(db, `tenants/${tenantId}/${name}`)).id;
  const { transaction, ops } = planTransaction(
    input,
    feed && {
      feed: { id: feed.id, name: feed.name },
      eventId: id('events'),
      priceId: id('prices'),
    },
  );
  if (source) {
    const by = {
      userId: transaction.createdBy,
      today: todayIstanbul(new Date(transaction.createdAt)),
      now: transaction.createdAt,
    };
    ops.push(planRawInput(id('rawInputs'), source.trace, source, by));
  }
  return { transaction, server: applyOps(db, tenantId, ops) };
}

export const newTransactionId = (db: Firestore, tenantId: string) =>
  doc(transactions(db, tenantId)).id;

export const voidTransaction = (
  db: Firestore,
  tenantId: string,
  tx: Transaction,
  by: { voidedBy: string; voidedAt: string },
) => applyOps(db, tenantId, planVoidTransaction(tx, by));
