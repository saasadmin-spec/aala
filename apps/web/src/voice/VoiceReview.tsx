import { assignAnimal, type VoiceAction, type VoiceItem } from '@suru/ai';
import type { AnimalView, ISODate } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { Sheet } from '../components/Sheet';
import type { EventDraft } from '../data/records';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { ConfirmRecord } from '../record/ConfirmRecord';
import { animalLabel } from '../today/taskText';

type RecordAction = Extract<VoiceAction, { kind: 'record' }>;

interface Props {
  /** Defter sayfasında döküm yoktur (`transcript` boş). */
  action: Pick<RecordAction, 'transcript' | 'unsupported'>;
  items: VoiceItem[];
  onItems: (items: VoiceItem[]) => void;
  /** Sesle düzeltme sayısı; kart yeniden kurulur. */
  revision?: number;
  animals: ReadonlyMap<string, AnimalView>;
  today: ISODate;
  voice?: { label: string; onPress: () => void };
  note?: string | undefined;
  onConfirm: (drafts: EventDraft[]) => void;
  onClose: () => void;
}

const typeLabel = (type: string) => t(`event.${type}` as TrKey);

/** Önce belirsiz hayvanlar sorulur, sonra her şey onay kartında gösterilir. */
export function VoiceReview(props: Props) {
  const { action, items, onItems: setItems, animals, today, onConfirm, onClose } = props;
  const open = items.findIndex((i) => i.unknown.length > 0);

  if (open >= 0) {
    const item = items[open]!;
    const { ref, candidates } = item.unknown[0]!;
    const ids = candidates.length > 0 ? candidates : [...animals.keys()];
    return (
      <Sheet
        title={t(candidates.length > 0 ? 'voice.which' : 'voice.noMatch', { ref })}
        onClose={onClose}
      >
        {action.transcript && (
          <p className="t-meta text-steel-text">{t('sheet.heard', { text: action.transcript })}</p>
        )}
        <SelectField
          id="voice-animal"
          label={typeLabel(item.draft.type)}
          value=""
          onChange={(id) =>
            id && setItems(items.map((i, n) => (n === open ? assignAnimal(i, id) : i)))
          }
          options={[
            { value: '', label: t('form.choose') },
            ...ids.flatMap((id) => {
              const a = animals.get(id);
              return a ? [{ value: id, label: animalLabel(a) }] : [];
            }),
          ]}
        />
        <BigButton variant="text" onClick={() => setItems(items.filter((_, n) => n !== open))}>
          {t('sheet.remove')}
        </BigButton>
      </Sheet>
    );
  }

  const usable = items.filter((i) => i.invalid.length === 0);
  const unsure = new Set<object>(usable.filter((i) => i.lowConfidence).map((i) => i.draft));
  const notes = [
    ...items
      .filter((i) => i.invalid.length > 0)
      .map((i) => t('voice.invalid', { type: typeLabel(i.draft.type) })),
    ...action.unsupported.map((type) => t('voice.unsupported', { type: typeLabel(type) })),
    ...(unsure.size > 0 ? [t('photo.notebook.check')] : []),
    ...(props.note ? [props.note] : []),
  ];
  return (
    <ConfirmRecord
      key={props.revision ?? 0}
      {...(props.voice && { voice: props.voice })}
      lowConfidence={(d) => unsure.has(d)}
      drafts={usable.map((i) => i.draft as EventDraft)}
      animals={animals}
      today={today}
      {...(action.transcript && { heard: action.transcript })}
      extraNotes={notes}
      onConfirm={onConfirm}
      onCancel={onClose}
    />
  );
}
