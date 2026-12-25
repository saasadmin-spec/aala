import { useState } from 'react';
import type { VoiceAction } from '@suru/ai';
import type { AnimalView, ISODate } from '@suru/domain';
import { useAuth } from '../auth';
import { MicButton } from '../components/MicButton';
import { Sheet } from '../components/Sheet';
import type { EventDraft } from '../data/records';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { interpretClip } from './interpret';
import { useRecorder } from './useRecorder';
import { VoiceReview } from './VoiceReview';

interface Props {
  animals: ReadonlyMap<string, AnimalView>;
  today: ISODate;
  onConfirm: (drafts: EventDraft[]) => void;
  onOpenAnimal: (id: string) => void;
}

const errorKey = (e: unknown): TrKey =>
  !navigator.onLine
    ? 'voice.error.offline'
    : (e as { code?: string }).code === 'functions/resource-exhausted'
      ? 'voice.error.limit'
      : 'voice.error.failed';

/** Büyük mikrofon: konuş → öneri → onay kartı. */
export function VoiceControl({ animals, today, onConfirm, onOpenAnimal }: Props) {
  const tenantId = useAuth((s) => s.activeTenantId);
  const [processing, setProcessing] = useState(false);
  const [action, setAction] = useState<VoiceAction>();
  const [message, setMessage] = useState<string>();

  const handle = async (clip: Blob) => {
    if (!tenantId) return;
    setProcessing(true);
    try {
      const [first] = await interpretClip(tenantId, clip, [...animals.values()], today);
      if (!first || first.kind === 'not_understood') setMessage(t('voice.notUnderstood'));
      else if (first.kind === 'not_yet') setMessage(t(`voice.notYet.${first.feature}`));
      else if (first.kind === 'show_animal' && first.animalIds.length === 1)
        onOpenAnimal(first.animalIds[0]!);
      else if (first.kind === 'record') setAction(first);
      else setMessage(t('voice.notUnderstood'));
    } catch (e) {
      console.error('[ses]', e);
      setMessage(t(errorKey(e)));
    } finally {
      setProcessing(false);
    }
  };

  const { recording, level, start, stop } = useRecorder((clip) => void handle(clip));

  const press = async () => {
    if (processing) return;
    if (recording) return stop();
    setMessage(undefined);
    const error = await start();
    if (error) setMessage(t(`voice.error.${error}`));
  };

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
      {action?.kind === 'record' && (
        <VoiceReview
          action={action}
          animals={animals}
          today={today}
          onConfirm={(drafts) => {
            setAction(undefined);
            onConfirm(drafts);
          }}
          onClose={() => setAction(undefined)}
        />
      )}
      {message && (
        <Sheet title={message} onClose={() => setMessage(undefined)}>
          {null}
        </Sheet>
      )}
    </>
  );
}
