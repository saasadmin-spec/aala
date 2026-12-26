import { useMemo, useRef, useState } from 'react';
import { can, todayIstanbul, viewSummary } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { useSummaryState } from '../data/SummaryProvider';
import { reportFailure, useRecords } from '../data/useRecords';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { useRecorder } from '../voice/useRecorder';
import { newRow } from './AnimalRows';
import { AnimalsCard } from './AnimalsCard';
import { lookupEarTags } from './lookupEarTags';
import { resizeImage } from './resize';
import { usePhotoQueue } from './usePhotoQueue';

/** Toplu kurulum: küpeyi çek → adını söyle → sıradaki; sonunda tek onay listesi. */
export function BulkSetupScreen() {
  const tenantId = useAuth((s) => s.activeTenantId);
  const userId = useAuth((s) => s.user?.uid);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const state = useSummaryState();
  const records = useRecords();
  const today = todayIstanbul(new Date());
  const summary = state.status === 'ready' ? state.summary : undefined;
  const animals = useMemo(
    () => new Map(summary && viewSummary(summary, today).animals.map((a) => [a.id, a])),
    [summary, today],
  );
  const herd = useMemo(() => [...animals.values()], [animals]);
  const queue = usePhotoQueue(tenantId ?? undefined, userId, summary && herd);

  const input = useRef<HTMLInputElement>(null);
  const [shot, setShot] = useState<Blob>();
  const [reviewing, setReviewing] = useState(false);
  const [saved, setSaved] = useState<number>();

  const enqueue = (audio?: Blob) => {
    if (!shot) return;
    setShot(undefined);
    void queue.add({ image: shot, audio, recordedOn: today });
  };
  const { recording, start, stop } = useRecorder(enqueue);
  const [micError, setMicError] = useState(false);

  if (role && !can(role, 'animal.createDelete'))
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
        <ScreenHeader title={t('photo.bulk.title')} />
        <p className="t-body">{t('form.animal.notAllowed')}</p>
      </div>
    );

  const read = queue.items.filter((i) => i.read);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setSaved(undefined);
    try {
      setShot(await resizeImage(file));
    } catch (e) {
      console.error('[foto]', e);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('photo.bulk.title')} />
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        data-testid="bulk-input"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {saved !== undefined && (
        <p role="status" className="t-title">
          {t('photo.saved', { n: saved })}
        </p>
      )}

      {!reviewing && !shot && (
        <>
          <p className="t-body">{t('photo.bulk.intro')}</p>
          <BigButton fullWidth onClick={() => input.current?.click()}>
            {t('photo.bulk.shoot')}
          </BigButton>
        </>
      )}
      {!reviewing && shot && (
        <>
          <p className="t-title">{t('photo.bulk.sayName')}</p>
          <BigButton
            fullWidth
            onClick={() => {
              if (recording) stop();
              else void start().then((error) => setMicError(!!error));
            }}
          >
            {t(recording ? 'photo.bulk.stop' : 'photo.bulk.speak')}
          </BigButton>
          {micError && <p className="t-body font-bold">{t('voice.error.denied')}</p>}
          <BigButton variant="secondary" fullWidth disabled={recording} onClick={() => enqueue()}>
            {t('photo.bulk.noName')}
          </BigButton>
        </>
      )}

      {queue.items.length > 0 && !reviewing && !shot && (
        <>
          <p className="t-title" role="status">
            {t('photo.bulk.progress', { n: queue.items.length, read: read.length })}
          </p>
          {!queue.online && <p className="t-body">{t('photo.error.offline')}</p>}
          {!!queue.failed && queue.online && (
            <>
              <p className="t-body font-bold">{t('photo.error.failed')}</p>
              <BigButton variant="secondary" fullWidth onClick={queue.retry}>
                {t('voice.queue.process')}
              </BigButton>
            </>
          )}
          <BigButton
            variant="secondary"
            fullWidth
            disabled={read.length === 0}
            onClick={() => setReviewing(true)}
          >
            {t('photo.bulk.review', { n: read.length })}
          </BigButton>
        </>
      )}

      {reviewing && (
        <>
          <AnimalsCard
            initial={read.map((i) =>
              newRow({
                key: i.id,
                earTag: i.read!.earTag,
                name: i.read!.name ?? '',
                lowConfidence: i.read!.lowConfidence,
              }),
            )}
            today={today}
            knownEarTags={(rows) =>
              lookupEarTags(
                rows.map((r) => r.earTag),
                animals,
                (ids) => (records ? records.earTags(ids) : Promise.resolve({})),
              )
            }
            onConfirm={(rows, known) => {
              if (!records) return;
              const reviewed = read.map((i) => i.id);
              records
                .addAnimals(rows, known, {
                  trace: {
                    kind: 'photo',
                    transcript: '',
                    toolCalls: read.flatMap((i) => i.read!.toolCalls),
                  },
                  outcome: 'confirmed',
                  correctedFields: [],
                })
                .then(async (r) => {
                  r.server.catch(reportFailure);
                  await queue.remove(reviewed);
                  setReviewing(false);
                  setSaved(rows.length);
                })
                .catch(reportFailure);
            }}
          />
          <BigButton variant="text" onClick={() => setReviewing(false)}>
            {t('sheet.cancel')}
          </BigButton>
        </>
      )}
    </div>
  );
}
