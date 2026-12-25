import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { SummarySchema, type Summary } from '@suru/domain';
import { db } from '../firebase/client';
import { countReads } from '../firebase/readCounter';

export type SummaryState =
  | { status: 'loading' }
  | { status: 'ready'; summary: Summary; fromCache: boolean }
  /** Eski biçim ya da doküman yok: günlük bakım yeniden kurar. */
  | { status: 'outdated' }
  | { status: 'error' };

/**
 * Ana ekranın TEK canlı dinleyicisi (CLAUDE.md Firestore kuralları). Uygulamada başka
 * `onSnapshot` kullanımı ESLint ile yasaktır. Görünüm için `viewSummary(summary, today)`.
 */
export function useSummary(tenantId: string | undefined): SummaryState {
  const [state, setState] = useState<SummaryState>({ status: 'loading' });
  useEffect(() => {
    setState({ status: 'loading' });
    if (!tenantId) return;
    return onSnapshot(
      doc(db, `tenants/${tenantId}/summary/current`),
      (snap) => {
        const { fromCache, hasPendingWrites } = snap.metadata;
        // Kendi yazmamızın yankısı okuma sayılmaz.
        if (!fromCache && !hasPendingWrites) countReads(1, 'summary');
        const parsed = SummarySchema.safeParse(snap.data());
        setState(
          parsed.success
            ? { status: 'ready', summary: parsed.data, fromCache }
            : { status: 'outdated' },
        );
      },
      () => setState({ status: 'error' }),
    );
  }, [tenantId]);
  return state;
}
