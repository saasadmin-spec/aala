import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { todayIstanbul, viewSummary, type DomainEvent, type TaskView } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import type { EventDraft, VoiceSource } from '../data/records';
import { reportFailure, useRecordError, useRecords } from '../data/useRecords';
import { useFeatures } from '../data/useFeatures';
import { useSummaryState } from '../data/SummaryProvider';
import { t } from '../i18n/t';
import { ConfirmRecord } from '../record/ConfirmRecord';
import { completionCard, type CompletionCard } from '../record/completionCard';
import { SnoozeSheet } from './SnoozeSheet';
import { taskTitle } from './taskText';
import { TodayList } from './TodayList';
import { UndoBar } from './UndoBar';
import { VoiceControl } from '../voice/VoiceControl';
import { PhotoControl } from '../photo/PhotoControl';

export interface Done {
  message: string;
  events?: DomainEvent[];
}

/** Ana ekran: bugünün işleri ve büyük kayıt düğmesi. Tek okuma: özet dokümanı. */
export function TodayScreen() {
  const navigate = useNavigate();
  const state = useSummaryState();
  const records = useRecords();
  const failed = useRecordError((s) => s.failed);
  const features = useFeatures();
  const today = todayIstanbul(new Date());
  const summary = state.status === 'ready' ? state.summary : undefined;
  const view = useMemo(() => summary && viewSummary(summary, today), [summary, today]);

  const [pending, setPending] = useState<CompletionCard & { task: TaskView }>();
  const [snoozing, setSnoozing] = useState<TaskView>();
  const [health, setHealth] = useState<{
    draft: EventDraft;
    source: VoiceSource;
    photo: Blob;
    done: () => void;
  }>();
  const [done, setDone] = useState<Done>();

  /** Arayüz sunucu onayını beklemez (çevrimdışı); red gelirse uyarı gösterilir. */
  const track = (work: Promise<{ server: Promise<void> }>) =>
    work.then((r) => r.server).catch(reportFailure);

  const closeTask = (task: TaskView) => {
    if (!records) return;
    useRecordError.getState().set(false);
    setPending(undefined);
    setDone({ message: t('toast.closed') });
    void track(records.actOnTask(task.id, { type: 'done' }));
  };

  const onDone = async (task: TaskView) => {
    if (!records) return;
    try {
      const card = completionCard(task, today, await records.settings());
      if (!card) return closeTask(task);
      setDone(undefined);
      setPending({ ...card, task });
    } catch (e) {
      reportFailure(e);
    }
  };

  const save = (drafts: EventDraft[], taskIds: string[], voice?: VoiceSource, photo?: Blob) => {
    if (!records) return;
    useRecordError.getState().set(false);
    void track(
      records.commitRecord(drafts, taskIds, voice, photo).then((committed) => {
        setPending(undefined);
        setDone({ message: t('toast.saved'), events: committed.events });
        return committed;
      }),
    );
  };

  const undoLast =
    done?.events && records
      ? () => {
          const events = done.events!;
          setDone({ message: t('toast.undone') });
          void track(records.undo(events));
        }
      : undefined;

  const animals = new Map(view?.animals.map((a) => [a.id, a]));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-4">
        {failed && (
          <p role="alert" className="t-body font-bold">
            {t('record.failed')}
          </p>
        )}
        {state.status === 'loading' && <p className="t-title">{t('today.loading')}</p>}
        {state.status === 'outdated' && <p className="t-title">{t('today.preparing')}</p>}
        {state.status === 'error' && <p className="t-title">{t('today.error')}</p>}
        {view && view.animals.length === 0 && (
          <div className="flex flex-col gap-3">
            <p className="t-title">{t('today.noAnimals')}</p>
            <BigButton onClick={() => navigate('/toplu-kurulum')}>
              {t('photo.bulk.title')}
            </BigButton>
            <BigButton variant="secondary" onClick={() => navigate('/hayvan-ekle')}>
              {t('today.addAnimal')}
            </BigButton>
          </div>
        )}
        {view && (
          <TodayList
            view={view}
            today={today}
            onDone={(task) => void onDone(task)}
            onSnooze={setSnoozing}
            onOpenAnimal={(id) => navigate(`/hayvan/${id}`)}
            onOpenEquipment={(id) => navigate(`/ekipman/${id}`)}
            onOpenParcel={(id) => navigate(`/tarla/${id}`)}
          />
        )}
      </div>

      {done && (
        <UndoBar
          message={done.message}
          onClose={() => setDone(undefined)}
          {...(undoLast && { onUndo: undoLast })}
        />
      )}

      {features?.milking && (
        <BigButton variant="secondary" fullWidth onClick={() => navigate('/sagim')}>
          {t('milking.title')}
        </BigButton>
      )}

      <div className="relative flex shrink-0 items-center justify-center gap-6 pt-2">
        <BigButton variant="secondary" className="w-24 px-2" onClick={() => navigate('/kayit')}>
          <span className="t-meta">{t('today.manual')}</span>
        </BigButton>
        <VoiceControl
          animals={animals}
          tasks={view ? [...view.openTasks, ...view.equipmentDue] : []}
          today={today}
          ready={!!view}
          onConfirm={(drafts, voice) => save(drafts, [], voice)}
          onReject={(trace) => records && void track(records.rejectVoice(trace))}
          onUndo={undoLast}
          onTask={(task) => void onDone(task)}
          onOpenAnimal={(id) => navigate(`/hayvan/${id}`)}
        />
        <PhotoControl
          animals={animals}
          today={today}
          ready={!!view && !!records}
          earTags={(ids) => (records ? records.earTags(ids) : Promise.resolve({}))}
          onAddAnimals={(rows, known, source) => {
            if (!records) return;
            useRecordError.getState().set(false);
            void track(
              records.addAnimals(rows, known, source).then((r) => {
                setDone({ message: t('photo.saved', { n: rows.length }) });
                return r;
              }),
            );
          }}
          onOpenAnimal={(id) => navigate(`/hayvan/${id}`)}
          onSaveDraft={(draft, source) => {
            if (!records) return;
            useRecordError.getState().set(false);
            void track(
              records.saveDraft(draft, source).then((r) => {
                setDone({ message: t('photo.draft.saved') });
                return r;
              }),
            );
          }}
          onSaveEvents={(drafts, source) => save(drafts, [], source)}
          onHealth={(draft, source, photo, done) => setHealth({ draft, source, photo, done })}
          onManualAnimal={() => navigate('/hayvan-ekle')}
        />
      </div>

      {pending && (
        <ConfirmRecord
          drafts={pending.drafts}
          animals={animals}
          today={today}
          {...(pending.choices && { choices: pending.choices })}
          {...(pending.closable && {
            secondary: { label: t('sheet.closeOnly'), onPick: () => closeTask(pending.task) },
          })}
          onConfirm={(drafts) => save(drafts, [pending.task.id])}
          onCancel={() => setPending(undefined)}
        />
      )}
      {health && (
        <ConfirmRecord
          drafts={[health.draft]}
          animals={animals}
          today={today}
          extraNotes={[t('photo.health.attached')]}
          onConfirm={(drafts) => {
            setHealth(undefined);
            health.done();
            save(drafts, [], health.source, health.photo);
          }}
          onCancel={() => {
            setHealth(undefined);
            health.done();
          }}
        />
      )}
      {snoozing && records && (
        <SnoozeSheet
          title={taskTitle(snoozing)}
          today={today}
          onClose={() => setSnoozing(undefined)}
          onPick={(until) => {
            setSnoozing(undefined);
            setDone({ message: t('toast.snoozed') });
            void track(records.actOnTask(snoozing.id, { type: 'snooze', until }));
          }}
        />
      )}
    </div>
  );
}
