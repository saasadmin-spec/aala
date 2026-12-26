import { useState } from 'react';
import { withDate, type VoiceItem } from '@suru/ai';
import type { AnimalView, EventType, ISODate } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { Sheet } from '../components/Sheet';
import { TextField } from '../components/TextField';
import type { EventDraft } from '../data/records';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { animalLabel } from '../today/taskText';
import { VoiceReview } from '../voice/VoiceReview';

interface Props {
  rows: VoiceItem[];
  unsupported: EventType[];
  animals: ReadonlyMap<string, AnimalView>;
  today: ISODate;
  onConfirm: (drafts: EventDraft[]) => void;
  onClose: () => void;
}

/** Defter sayfası: önce okunamayan tarihler, sonra belirsiz hayvanlar, en son tek onay listesi. */
export function NotebookReview({ rows, unsupported, animals, today, onConfirm, onClose }: Props) {
  const [items, setItems] = useState(rows);
  const [dated, setDated] = useState(() => rows.every((r) => r.draft.date));

  if (!dated)
    return (
      <Sheet title={t('photo.notebook.dates')} onClose={onClose}>
        {items.map((item, i) => {
          if (rows[i]!.draft.date) return null;
          const names = [
            ...(item.draft.animalIds ?? []).flatMap((id) => {
              const a = animals.get(id);
              return a ? [animalLabel(a)] : [];
            }),
            ...item.unknown.map((u) => u.ref),
          ];
          return (
            <TextField
              key={i}
              type="date"
              id={`notebook-date-${i}`}
              label={[t(`event.${item.draft.type}` as TrKey), ...names].join(' · ')}
              value={item.draft.date}
              max={today}
              onChange={(date) => setItems(items.map((x, n) => (n === i ? withDate(x, date) : x)))}
            />
          );
        })}
        {/* Tarihi boş bırakılan satır kaydedilmez ve kartta bildirilir. */}
        <BigButton fullWidth onClick={() => setDated(true)}>
          {t('photo.health.next')}
        </BigButton>
      </Sheet>
    );

  return (
    <VoiceReview
      action={{ transcript: '', unsupported }}
      items={items}
      onItems={setItems}
      animals={animals}
      today={today}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}
