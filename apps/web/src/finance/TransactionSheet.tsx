import { useEffect, useState } from 'react';
import {
  timestampIstanbul,
  todayIstanbul,
  toTransaction,
  type FeedItem,
  type TransactionFields,
} from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { Sheet } from '../components/Sheet';
import { readFeedItems } from '../data/feed';
import { addTransaction, newTransactionId } from '../data/finance';
import type { VoiceSource } from '../data/records';
import { reportFailure } from '../data/useRecords';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import { dateLabel } from '../today/dates';
import { detail, headline } from './summaryLine';
import { TransactionForm } from './TransactionForm';

interface Props {
  /** Yem listesi okununca öneri alanlara dönüşür. */
  propose: (feeds: readonly FeedItem[]) => TransactionFields;
  source: 'voice' | 'photo';
  trace: VoiceSource['trace'];
  heard?: string;
  /** Fotoğraftan emin okunamayan alan adları. */
  check?: readonly string[];
  onClose: () => void;
}

/** Sesle ya da fatura fotoğrafıyla gelen gider/gelirin onay kartı; onaylanmadan yazılmaz. */
export function TransactionSheet({ propose, source, trace, heard, check, onClose }: Props) {
  const tenantId = useAuth((s) => s.activeTenantId);
  const userId = useAuth((s) => s.user?.uid);
  const today = todayIstanbul(new Date());
  const [feeds, setFeeds] = useState<FeedItem[]>();
  const [fields, setFields] = useState<TransactionFields>();
  const [proposed, setProposed] = useState<TransactionFields>();

  useEffect(() => {
    if (!tenantId) return;
    // Yem listesi okunamazsa gider yine kaydedilebilir; yalnızca stok bağlanmaz.
    void readFeedItems(db, tenantId)
      .catch(() => [])
      .then((list) => {
        const first = propose(list);
        setFeeds(list);
        setProposed(first);
        setFields(first);
      });
  }, [tenantId]);

  if (!tenantId || !userId) return null;
  if (!fields || !feeds)
    return (
      <Sheet title={t('finance.confirm.title')} onClose={onClose}>
        <p className="t-body">{t('report.loading')}</p>
      </Sheet>
    );
  const draft = toTransaction(fields, {
    id: 'taslak',
    createdBy: userId,
    createdAt: timestampIstanbul(new Date()),
    source,
  });

  const save = () => {
    if (!draft) return;
    const changed = (Object.keys(fields) as (keyof TransactionFields)[]).filter(
      (k) => fields[k] !== proposed?.[k],
    );
    const { server } = addTransaction(
      db,
      tenantId,
      { ...draft, id: newTransactionId(db, tenantId) },
      feeds.find((f) => f.id === draft.feedItemId),
      { trace, outcome: changed.length ? 'corrected' : 'confirmed', correctedFields: changed },
    );
    server.catch(reportFailure);
    onClose();
  };

  return (
    <Sheet title={t('finance.confirm.title')} onClose={onClose}>
      {heard && <p className="t-meta text-steel-text">{t('sheet.heard', { text: heard })}</p>}
      {!!check?.length && <p className="t-body font-bold">{t('finance.confirm.check')}</p>}
      {draft ? (
        <div className="rounded-row border border-line p-4">
          <p className="t-title">{headline(draft)}</p>
          <p className="t-body">{detail(draft, feeds)}</p>
          <p className="t-meta text-steel-text">{dateLabel(draft.date, today)}</p>
        </div>
      ) : (
        <p className="t-body font-bold text-alarm">{t('finance.confirm.missing')}</p>
      )}
      <BigButton fullWidth disabled={!draft} onClick={save}>
        {t('sheet.confirm')}
      </BigButton>
      <TransactionForm
        fields={fields}
        onChange={(patch) => setFields((f) => f && { ...f, ...patch })}
        feeds={feeds}
      />
    </Sheet>
  );
}
