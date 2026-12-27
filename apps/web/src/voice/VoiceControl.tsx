import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { reportPath } from '../reports/reportLink';
import { applyCorrection, type ToolCall, type VoiceAction, type VoiceItem } from '@suru/ai';
import {
  correctedFields,
  type AnimalView,
  type ISODate,
  type TaskView,
  assignMilking,
  can,
  defaultSettings,
  spokenToFields,
  timestampIstanbul,
} from '@suru/domain';
import { useAuth } from '../auth';
import { TransactionSheet } from '../finance/TransactionSheet';
import { FieldSheet } from '../crop/FieldSheet';
import { useRecords } from '../data/useRecords';
import { BigButton } from '../components/BigButton';
import { MicButton } from '../components/MicButton';
import { Sheet } from '../components/Sheet';
import type { EventDraft, VoiceSource } from '../data/records';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { animalLabel, taskTitle } from '../today/taskText';
import { interpretClip } from './interpret';
import { readKnownEquipment } from '../data/equipment';
import { db } from '../firebase/client';
import { matchTasks } from './matchTasks';
import { isStale, nextToProcess, type QueuedClip } from './queue';
import { useRecorder } from './useRecorder';
import { useVoiceQueue } from './useVoiceQueue';
import { VoiceReview } from './VoiceReview';

interface Props {
  animals: ReadonlyMap<string, AnimalView>;
  tasks: readonly TaskView[];
  today: ISODate;
  /** Sürü özeti yüklendi mi; yüklenmeden kuyruk işlenmez (hayvanlar eşlenemez). */
  ready: boolean;
  onConfirm: (drafts: EventDraft[], voice: VoiceSource) => void;
  onReject: (trace: VoiceSource['trace']) => void;
  /** Geri alınabilecek son kayıt varsa. */
  onUndo?: (() => void) | undefined;
  onTask: (task: TaskView) => void;
  onOpenAnimal: (id: string) => void;
}

type RecordAction = Extract<VoiceAction, { kind: 'record' }>;

/** Kuyruktan gelen ekran, kapanınca kaydını kuyruktan siler. */
interface Origin {
  queueId?: string | undefined;
}

/** Açık olan tek şey: onay kartı, soru, seçim ya da bilgi. */
type View = Origin &
  (
    | {
        kind: 'review';
        action: RecordAction;
        toolCalls: ToolCall[];
        items: VoiceItem[];
        revision: number;
        note?: string;
      }
    | {
        kind: 'transaction';
        action: Extract<VoiceAction, { kind: 'transaction' }>;
        toolCalls: ToolCall[];
      }
    | {
        kind: 'field';
        action: Extract<VoiceAction, { kind: 'field' }>;
        toolCalls: ToolCall[];
      }
    | { kind: 'question'; question: string; options: string[]; said: string }
    | { kind: 'undo' }
    | { kind: 'tasks'; tasks: TaskView[] }
    | { kind: 'animals'; ids: string[] }
    | { kind: 'message'; text: string }
  );

/** Bağlantı kaynaklı hata: kayıt kuyruğa alınır. */
const isNetworkError = (e: unknown) =>
  !navigator.onLine ||
  ['functions/unavailable', 'functions/deadline-exceeded'].includes(
    (e as { code?: string }).code ?? '',
  );

const errorKey = (e: unknown): TrKey =>
  !navigator.onLine
    ? 'voice.error.offline'
    : (e as { code?: string }).code === 'functions/resource-exhausted'
      ? 'voice.error.limit'
      : 'voice.error.failed';

const message = (key: TrKey): View => ({ kind: 'message', text: t(key) });

/** Modele giden "ekranda ne var" notu. */
function notesFor(view: View | undefined, animals: Props['animals']): string[] {
  if (view?.kind === 'question')
    return [`Önceki ifade: ${view.said}`, `Sorulan soru: ${view.question}`];
  if (view?.kind !== 'review') return [];
  return view.items.map((i) => {
    const names = (i.draft.animalIds ?? []).map((id) => {
      const a = animals.get(id);
      return a ? animalLabel(a) : '';
    });
    return `Onay bekleyen kart: ${i.draft.type} | ${names.join(', ')} | ${i.draft.date} | ${JSON.stringify(i.draft.payload)}`;
  });
}

/** Büyük mikrofon: konuş → öneri → onay. Bu bileşen hiçbir şeyi kendisi yazmaz. */
export function VoiceControl(props: Props) {
  const { animals, tasks, today } = props;
  const tenantId = useAuth((s) => s.activeTenantId);
  const [processing, setProcessing] = useState(false);
  const [view, setView] = useState<View>();
  const herd = [...animals.values()];
  const userId = useAuth((s) => s.user?.uid);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const navigate = useNavigate();
  const queue = useVoiceQueue(tenantId ?? undefined, userId);
  const failed = useRef(new Set<string>());

  const present = (action: VoiceAction, toolCalls: ToolCall[]): View | undefined => {
    switch (action.kind) {
      case 'record':
        return { kind: 'review', action, toolCalls, items: action.items, revision: 0 };
      case 'transaction':
        return role && can(role, 'finance.write')
          ? { kind: 'transaction', action, toolCalls }
          : message('finance.notAllowed');
      case 'field':
        return role && can(role, 'event.write') && role !== 'vet'
          ? { kind: 'field', action, toolCalls }
          : message('field.notAllowed');
      case 'clarify':
        return {
          kind: 'question',
          question: action.question,
          options: action.options,
          said: action.transcript,
        };
      case 'show_animal':
        if (action.animalIds.length !== 1)
          return action.animalIds.length
            ? { kind: 'animals', ids: action.animalIds }
            : message('voice.notUnderstood');
        props.onOpenAnimal(action.animalIds[0]!);
        return undefined;
      case 'complete_task': {
        const labelled = tasks.map((task) => {
          const animal = animals.get(task.animalId ?? '');
          return { task, label: `${taskTitle(task)} ${animal ? animalLabel(animal) : ''}` };
        });
        const found = matchTasks(action.taskRef, labelled).map((m) => m.task);
        return found.length ? { kind: 'tasks', tasks: found } : message('voice.task.none');
      }
      case 'undo':
        return props.onUndo ? { kind: 'undo' } : message('voice.undo.none');
      case 'show_report':
        navigate(reportPath(action.reportId, action.params));
        return undefined;
      case 'not_yet':
        return message(`voice.notYet.${action.feature}`);
      default:
        return message('voice.notUnderstood');
    }
  };

  const records = useRecords();

  const handle = async (clip: Blob, queued?: QueuedClip) => {
    if (!tenantId) return;
    const current = view;
    const answering = current?.kind === 'review' || current?.kind === 'question';
    const recordedOn = queued?.recordedOn ?? today;
    if (!navigator.onLine && !answering && !queued) {
      await queue.add(clip, recordedOn);
      return;
    }
    const queueId = queued?.id ?? current?.queueId;
    setProcessing(true);
    try {
      const { actions, toolCalls } = await interpretClip(
        tenantId,
        clip,
        herd,
        recordedOn,
        notesFor(current, animals),
        () => readKnownEquipment(db, tenantId),
      );
      let action = actions.find((a) => a.kind === 'record') ?? actions[0]!;
      // Sağımı söylenmeyen ölçüm, sesin KAYDEDİLDİĞİ saate göre sabah/akşam yazılır.
      if (action.kind === 'record' && action.items.some((i) => i.draft.type === 'milk_session')) {
        const settings = await records?.settings();
        const recorded = {
          date: recordedOn,
          time: timestampIstanbul(new Date(queued?.createdAt ?? Date.now())).slice(11, 16),
          milkingTimes: settings?.milkingTimes ?? defaultSettings.milkingTimes,
        };
        const items = action.items.map((i) => ({ ...i, draft: assignMilking(i.draft, recorded) }));
        action = { ...action, items };
      }
      if (current?.kind === 'review') {
        const items =
          action.kind === 'correct' ? applyCorrection(current.items, action, herd, today) : null;
        setView(
          items
            ? { ...current, items, revision: current.revision + 1, note: undefined }
            : { ...current, note: t('voice.correct.failed') },
        );
      } else {
        const next = present(action, toolCalls);
        setView(next && { ...next, queueId });
        if (!next && queueId) await queue.remove(queueId);
      }
    } catch (e) {
      console.error('[ses]', e);
      if (current?.kind === 'review') setView({ ...current, note: t(errorKey(e)) });
      else if (isNetworkError(e) && !queued && !answering) await queue.add(clip, recordedOn);
      else {
        if (queued) failed.current.add(queued.id);
        setView(message(errorKey(e)));
      }
    } finally {
      setProcessing(false);
    }
  };

  const { recording, level, start, stop } = useRecorder((clip) => void handle(clip));

  const press = async () => {
    if (processing) return;
    if (recording) return stop();
    if (view && view.kind !== 'review' && view.kind !== 'question') settle();
    const error = await start();
    if (error) setView(message(`voice.error.${error}`));
  };
  const settle = () => {
    if (view?.queueId) void queue.remove(view.queueId);
    setView(undefined);
  };
  const close = () => {
    stop();
    settle();
  };

  const idle = !view && !processing && !recording && props.ready;
  const next = nextToProcess(queue.items, failed.current, Date.now());
  useEffect(() => {
    if (idle && queue.online && next) void handle(next.clip, next);
  }, [idle, queue.online, next?.id]);
  const held = queue.items.find((i) => failed.current.has(i.id) || isStale(i, Date.now()));
  const trace = (v: Extract<View, { kind: 'review' }>) => ({
    transcript: v.action.transcript,
    toolCalls: v.toolCalls,
  });
  const inCard = (idle: TrKey) =>
    t(recording ? 'voice.correct.stop' : processing ? 'voice.correct.wait' : idle);

  return (
    <>
      <div data-testid="mic">
        {queue.items.length > 0 && !view && (
          <div className="flex flex-col items-center">
            <p className="t-meta text-center" role="status">
              {t('voice.queue.waiting', { n: queue.items.length })}
            </p>
            {held && queue.online && idle && (
              <div className="flex gap-3">
                <BigButton
                  variant="text"
                  onClick={() => {
                    failed.current.delete(held.id);
                    void handle(held.clip, held);
                  }}
                >
                  {t('voice.queue.process')}
                </BigButton>
                <BigButton variant="text" onClick={() => void queue.remove(held.id)}>
                  {t('voice.queue.delete')}
                </BigButton>
              </div>
            )}
          </div>
        )}
        <MicButton
          state={recording ? 'listening' : processing ? 'processing' : 'idle'}
          level={level}
          idleLabel={t('mic.idle')}
          onPress={() => void press()}
        />
        {recording && <p className="t-meta text-center text-steel-text">{t('mic.stop')}</p>}
      </div>
      {view?.kind === 'review' && (
        <VoiceReview
          action={view.action}
          items={view.items}
          onItems={(items) => setView({ ...view, items })}
          revision={view.revision}
          note={view.note}
          animals={animals}
          today={today}
          voice={{ label: inCard('voice.correct'), onPress: () => void press() }}
          onConfirm={(drafts) => {
            const proposed = view.action.items.map((i) => i.draft);
            const changed = correctedFields(proposed, drafts);
            settle();
            props.onConfirm(drafts, {
              trace: trace(view),
              outcome: changed.length ? 'corrected' : 'confirmed',
              correctedFields: changed,
            });
          }}
          onClose={() => {
            props.onReject(trace(view));
            close();
          }}
        />
      )}
      {view?.kind === 'transaction' && (
        <TransactionSheet
          propose={(feeds) => spokenToFields(view.action.entry, feeds, today)}
          source="voice"
          trace={{ transcript: view.action.transcript, toolCalls: view.toolCalls }}
          heard={view.action.transcript}
          onClose={close}
        />
      )}
      {view?.kind === 'field' && (
        <FieldSheet
          entry={view.action.entry}
          trace={{ transcript: view.action.transcript, toolCalls: view.toolCalls }}
          onClose={close}
        />
      )}
      {view?.kind === 'question' && (
        <Sheet title={view.question} onClose={close}>
          <p className="t-meta text-steel-text">{t('sheet.heard', { text: view.said })}</p>
          {view.options.length > 0 && <p className="t-body">{view.options.join(' · ')}</p>}
          <BigButton fullWidth onClick={() => void press()}>
            {inCard('voice.answer')}
          </BigButton>
        </Sheet>
      )}
      {view?.kind === 'undo' && (
        <Sheet title={t('voice.undo.title')} onClose={close}>
          <BigButton
            fullWidth
            onClick={() => {
              settle();
              props.onUndo?.();
            }}
          >
            {t('toast.undo')}
          </BigButton>
        </Sheet>
      )}
      {view?.kind === 'tasks' && (
        <Sheet title={t('voice.task.title')} onClose={close}>
          {view.tasks.map((task) => {
            const animal = animals.get(task.animalId ?? '');
            return (
              <BigButton
                key={task.id}
                variant="secondary"
                fullWidth
                onClick={() => {
                  settle();
                  props.onTask(task);
                }}
              >
                {[taskTitle(task), animal && animalLabel(animal)].filter(Boolean).join(' · ')}
              </BigButton>
            );
          })}
        </Sheet>
      )}
      {view?.kind === 'animals' && (
        <Sheet title={t('form.animal')} onClose={close}>
          {view.ids.map((id) => {
            const animal = animals.get(id);
            return (
              animal && (
                <BigButton
                  key={id}
                  variant="secondary"
                  fullWidth
                  onClick={() => {
                    settle();
                    props.onOpenAnimal(id);
                  }}
                >
                  {animalLabel(animal)}
                </BigButton>
              )
            );
          })}
        </Sheet>
      )}
      {view?.kind === 'message' && (
        <Sheet title={view.text} onClose={close}>
          {null}
        </Sheet>
      )}
    </>
  );
}
