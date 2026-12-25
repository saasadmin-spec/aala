import { useState } from 'react';
import { applyCorrection, type ToolCall, type VoiceAction, type VoiceItem } from '@suru/ai';
import { correctedFields, type AnimalView, type ISODate, type TaskView } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { MicButton } from '../components/MicButton';
import { Sheet } from '../components/Sheet';
import type { EventDraft, VoiceSource } from '../data/records';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { animalLabel, taskTitle } from '../today/taskText';
import { interpretClip } from './interpret';
import { matchTasks } from './matchTasks';
import { useRecorder } from './useRecorder';
import { VoiceReview } from './VoiceReview';

interface Props {
  animals: ReadonlyMap<string, AnimalView>;
  tasks: readonly TaskView[];
  today: ISODate;
  onConfirm: (drafts: EventDraft[], voice: VoiceSource) => void;
  onReject: (trace: VoiceSource['trace']) => void;
  /** Geri alınabilecek son kayıt varsa. */
  onUndo?: (() => void) | undefined;
  onTask: (task: TaskView) => void;
  onOpenAnimal: (id: string) => void;
}

type RecordAction = Extract<VoiceAction, { kind: 'record' }>;

/** Açık olan tek şey: onay kartı, soru, seçim ya da bilgi. */
type View =
  | {
      kind: 'review';
      action: RecordAction;
      toolCalls: ToolCall[];
      items: VoiceItem[];
      revision: number;
      note?: string;
    }
  | { kind: 'question'; question: string; options: string[]; said: string }
  | { kind: 'undo' }
  | { kind: 'tasks'; tasks: TaskView[] }
  | { kind: 'animals'; ids: string[] }
  | { kind: 'message'; text: string };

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

  const present = (action: VoiceAction, toolCalls: ToolCall[]): View | undefined => {
    switch (action.kind) {
      case 'record':
        return { kind: 'review', action, toolCalls, items: action.items, revision: 0 };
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
      case 'not_yet':
        return message(`voice.notYet.${action.feature}`);
      default:
        return message('voice.notUnderstood');
    }
  };

  const handle = async (clip: Blob) => {
    if (!tenantId) return;
    const current = view;
    setProcessing(true);
    try {
      const { actions, toolCalls } = await interpretClip(
        tenantId,
        clip,
        herd,
        today,
        today,
        notesFor(current, animals),
      );
      const action = actions.find((a) => a.kind === 'record') ?? actions[0]!;
      if (current?.kind === 'review') {
        const items =
          action.kind === 'correct' ? applyCorrection(current.items, action, herd, today) : null;
        setView(
          items
            ? { ...current, items, revision: current.revision + 1, note: undefined }
            : { ...current, note: t('voice.correct.failed') },
        );
      } else setView(present(action, toolCalls));
    } catch (e) {
      console.error('[ses]', e);
      setView(
        current?.kind === 'review' ? { ...current, note: t(errorKey(e)) } : message(errorKey(e)),
      );
    } finally {
      setProcessing(false);
    }
  };

  const { recording, level, start, stop } = useRecorder((clip) => void handle(clip));

  const press = async () => {
    if (processing) return;
    if (recording) return stop();
    if (view && view.kind !== 'review' && view.kind !== 'question') setView(undefined);
    const error = await start();
    if (error) setView(message(`voice.error.${error}`));
  };
  const close = () => {
    stop();
    setView(undefined);
  };
  const trace = (v: Extract<View, { kind: 'review' }>) => ({
    transcript: v.action.transcript,
    toolCalls: v.toolCalls,
  });
  const inCard = (idle: TrKey) =>
    t(recording ? 'voice.correct.stop' : processing ? 'voice.correct.wait' : idle);

  return (
    <>
      <div data-testid="mic">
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
            setView(undefined);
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
              setView(undefined);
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
                  setView(undefined);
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
                  onClick={() => props.onOpenAnimal(id)}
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
