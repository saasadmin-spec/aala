import { useEffect, useState } from 'react';
import {
  can,
  matchParcel,
  openSeason,
  spokenToFieldInput,
  todayIstanbul,
  type DomainEvent,
  type FeedItem,
  type Parcel,
  type Season,
  type SpokenFieldWork,
  type Task,
  type VoiceTrace,
} from '@suru/domain';
import { useAuth } from '../auth';
import { SelectField } from '../components/SelectField';
import { Sheet } from '../components/Sheet';
import { readParcelEvents, readParcels, readParcelTasks, readSeasons } from '../data/crop';
import { readFeedItems } from '../data/feed';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import { FieldForm } from './FieldForm';
import { saveFieldRecord } from './save';

interface Props {
  entry: SpokenFieldWork;
  trace: VoiceTrace;
  onClose: () => void;
}

/** Sesle söylenen tarla işinin onay kartı. Onaylanmadan hiçbir şey yazılmaz. */
export function FieldSheet({ entry, trace, onClose }: Props) {
  const tenantId = useAuth((s) => s.activeTenantId)!;
  const userId = useAuth((s) => s.user?.uid)!;
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role)!;
  const today = todayIstanbul(new Date());
  const [base, setBase] = useState<{ parcels: Parcel[]; seasons: Season[]; feeds: FeedItem[] }>();
  const [parcelId, setParcelId] = useState('');
  const [detail, setDetail] = useState<{ id: string; events: DomainEvent[]; tasks: Task[] }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    Promise.all([
      readParcels(db, tenantId),
      readSeasons(db, tenantId),
      readFeedItems(db, tenantId),
    ]).then(
      ([parcels, seasons, feeds]) => {
        setBase({ parcels, seasons, feeds });
        setParcelId(matchParcel(parcels, entry.parcel)?.id ?? '');
      },
      () => setFailed(true),
    );
  }, [tenantId, entry.parcel]);

  useEffect(() => {
    if (!parcelId) return;
    Promise.all([
      readParcelEvents(db, tenantId, parcelId),
      readParcelTasks(db, tenantId, parcelId),
    ]).then(
      ([events, tasks]) => setDetail({ id: parcelId, events, tasks }),
      () => setFailed(true),
    );
  }, [tenantId, parcelId]);

  const parcel = base?.parcels.find((p) => p.id === parcelId);
  const season = parcel && openSeason(base!.seasons, parcel.id);

  return (
    <Sheet title={t('field.confirm.title')} onClose={onClose}>
      <p className="t-meta text-steel-text">{t('sheet.heard', { text: trace.transcript })}</p>
      {failed && (
        <p role="alert" className="t-body text-alarm">
          {t('param.error')}
        </p>
      )}
      {base && base.parcels.length === 0 && <p className="t-body">{t('parcel.none')}</p>}
      {base && base.parcels.length > 0 && (
        <SelectField
          id="field-parcel"
          label={t('field.parcel')}
          value={parcelId}
          onChange={setParcelId}
          options={[
            { value: '', label: t('field.parcel.choose') },
            ...base.parcels.filter((p) => p.active).map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
      )}
      {parcel && detail?.id === parcel.id && (
        <FieldForm
          key={parcel.id}
          initial={spokenToFieldInput(entry, today)}
          {...(season && { season })}
          events={detail.events}
          feeds={base!.feeds}
          money={can(role, 'finance.write')}
          today={today}
          submitLabel={t('sheet.confirm')}
          onSubmit={(input) => {
            saveFieldRecord(
              db,
              tenantId,
              {
                parcel,
                ...(season && { season }),
                tasks: detail.tasks,
                userId,
                manage: can(role, 'parcel.write'),
              },
              input,
              { trace, outcome: 'confirmed', correctedFields: [] },
            )?.catch(() => undefined);
            onClose();
          }}
        />
      )}
    </Sheet>
  );
}
