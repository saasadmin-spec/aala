import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { todayIstanbul, viewSummary, type DomainEvent } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { EarTag } from '../components/EarTag';
import { StageBadge } from '../components/StageBadge';
import { useSummaryState } from '../data/SummaryProvider';
import { animalEvents } from '../data/queries';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import { photoUrl } from '../photo/uploads';
import { ScreenHeader } from '../shells/ScreenHeader';
import { dateLabel } from '../today/dates';
import { animalLabel, taskTitle } from '../today/taskText';
import { eventText } from './eventText';

type History = DomainEvent[] | 'loading' | 'error';

/** Hayvan kartı: kimlik ve durum özetten (0 okuma), son 10 olay sorgudan. */
export function AnimalScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const tenantId = useAuth((s) => s.activeTenantId);
  const state = useSummaryState();
  const today = todayIstanbul(new Date());
  const view = useMemo(
    () => (state.status === 'ready' ? viewSummary(state.summary, today) : undefined),
    [state, today],
  );
  const [history, setHistory] = useState<History>('loading');
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    if (!tenantId) return;
    let live = true;
    setHistory('loading');
    animalEvents(db, tenantId, id, 10)
      .then((page) => live && setHistory(page.items.filter((e) => !e.voidedAt)))
      .catch((e) => {
        console.error('[geçmiş]', e);
        if (live) setHistory('error');
      });
    return () => {
      live = false;
    };
  }, [tenantId, id]);

  // Sekme tıklamada açılır; adres sonradan yazılır (açılır pencere engeline takılmamak için).
  const openPhoto = async (path: string) => {
    const tab = window.open('', '_blank');
    try {
      const url = await photoUrl(path);
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (e) {
      console.error('[fotoğraf]', e);
      tab?.close();
      setPhotoFailed(true);
    }
  };

  const animal = view?.animals.find((a) => a.id === id);
  const tasks = view?.openTasks.filter((task) => task.animalId === id) ?? [];

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={animal ? animalLabel(animal) : t('animal.title')} />
      {view && !animal && <p className="t-body">{t('animal.notFound')}</p>}
      {animal && (
        <>
          <div className="flex items-center gap-4">
            <EarTag
              shortTag={animal.tag ?? '—'}
              stage={animal.stage}
              closeUp={animal.closeUp ?? false}
              withdrawal={animal.flags.includes('withdrawal')}
            />
            <div className="flex flex-col items-start gap-2">
              <StageBadge stage={animal.stage} closeUp={animal.closeUp ?? false} />
              <p className="t-body">{t(`repro.${animal.repro}`)}</p>
              {animal.flags.includes('withdrawal') && animal.withdrawalUntil && (
                <p className="t-body font-bold">
                  {t('animal.withdrawal', { date: dateLabel(animal.withdrawalUntil, today) })}
                </p>
              )}
            </div>
          </div>
          <section className="flex flex-col gap-2">
            <h2 className="t-title">{t('animal.next')}</h2>
            {tasks.length === 0 && <p className="t-body">{t('animal.noTasks')}</p>}
            {tasks.map((task) => (
              <p key={task.id} className="t-body rounded-row bg-surface p-3">
                <strong>{dateLabel(task.dueDate, today)}</strong> {taskTitle(task)}
              </p>
            ))}
          </section>
          <BigButton onClick={() => navigate(`/kayit?hayvan=${id}`)}>{t('today.record')}</BigButton>
        </>
      )}
      <section className="flex flex-col gap-2">
        <h2 className="t-title">{t('animal.history')}</h2>
        {photoFailed && <p className="t-body">{t('photo.openFailed')}</p>}
        {history === 'loading' && <p className="t-body">{t('today.loading')}</p>}
        {history === 'error' && <p className="t-body">{t('animal.historyError')}</p>}
        {Array.isArray(history) && history.length === 0 && (
          <p className="t-body">{t('animal.noHistory')}</p>
        )}
        {Array.isArray(history) &&
          history.map((e) => (
            <p key={e.id} className="t-body rounded-row bg-surface p-3">
              <strong>{dateLabel(e.date, today)}</strong> {eventText(e)}
              {e.photos?.map((path) => (
                <BigButton key={path} variant="text" onClick={() => void openPhoto(path)}>
                  {t('photo.open')}
                </BigButton>
              ))}
            </p>
          ))}
      </section>
    </div>
  );
}
