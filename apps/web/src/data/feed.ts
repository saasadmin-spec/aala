import { collection, doc, getDocs, limit, query, type Firestore } from 'firebase/firestore';
import {
  FeedItemSchema,
  planFeedItem,
  planStockCount,
  type FeedItem,
  type ISODate,
} from '@suru/domain';
import { countReads } from '../firebase/readCounter';
import { applyOps } from './applyOps';

/** Bir aile işletmesindeki yem kalemi sayısı bunun çok altındadır. */
const PAGE = 30;
const items = (db: Firestore, tenantId: string) => collection(db, `tenants/${tenantId}/feedItems`);

export async function readFeedItems(db: Firestore, tenantId: string): Promise<FeedItem[]> {
  const snap = await getDocs(query(items(db, tenantId), limit(PAGE)));
  if (!snap.metadata.fromCache) countReads(Math.max(1, snap.size), 'feedItems');
  return snap.docs
    .flatMap((d) => {
      const parsed = FeedItemSchema.safeParse(d.data());
      return parsed.success ? [parsed.data] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}

export const newFeedId = (db: Firestore, tenantId: string) => doc(items(db, tenantId)).id;

export const saveFeedItem = (db: Firestore, tenantId: string, feed: FeedItem) =>
  applyOps(db, tenantId, planFeedItem(feed));

export function countStock(
  db: Firestore,
  tenantId: string,
  feed: FeedItem,
  count: { date: ISODate; kg: number },
  by: { createdBy: string; createdAt: string },
) {
  const eventId = doc(collection(db, `tenants/${tenantId}/events`)).id;
  const plan = planStockCount(feed, count, { eventId, ...by });
  return { feed: plan.feed, server: applyOps(db, tenantId, plan.ops) };
}
