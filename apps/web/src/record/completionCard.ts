import { completionFor, type ISODate, type Settings, type TaskView } from '@suru/domain';
import type { EventDraft } from '../data/records';
import { t } from '../i18n/t';
import type { ConfirmChoice } from './ConfirmRecord';

export interface CompletionCard {
  drafts: EventDraft[];
  choices?: ConfirmChoice[];
  /** Kayıt yazmadan kapatma seçeneği sunulur. */
  closable: boolean;
}

const withPayload = (payload: object) => (d: EventDraft) => ({ ...d, payload }) as EventDraft;

/** "Yapıldı" için ön-doldurulmuş onay kartı; `undefined` ise görev doğrudan kapanır. */
export function completionCard(
  task: Pick<TaskView, 'titleKey' | 'animalId'>,
  today: ISODate,
  settings: Pick<Settings, 'closeUpGroups'>,
): CompletionCard | undefined {
  const c = completionFor(task.titleKey);
  if (c.kind === 'close' || !task.animalId) return undefined;
  const draft = (type: string, payload: object = {}) =>
    ({
      type,
      date: today,
      animalIds: [task.animalId],
      source: 'manual',
      payload,
    }) as EventDraft;
  switch (c.kind) {
    case 'record':
      return {
        closable: false,
        drafts: [
          draft(
            c.type,
            c.type === 'group_move' ? { toGroup: settings.closeUpGroups[0] ?? 'Yakın kuru' } : {},
          ),
        ],
      };
    case 'observeOrClose':
      return { closable: true, drafts: [draft(c.type)] };
    case 'pregnancyResult':
      return {
        closable: false,
        drafts: [draft('pregnancy_check', { result: 'uncertain' })],
        choices: (['positive', 'negative', 'uncertain'] as const).map((result) => ({
          label: t(`pregnancy.${result}`),
          apply: withPayload({ result }),
        })),
      };
    case 'calving':
      return {
        closable: false,
        drafts: [draft('calving', { calves: [] })],
        choices: (['female', 'male'] as const).map((sex) => ({
          label: t(`calf.${sex}`),
          apply: (d: EventDraft) =>
            ({
              ...d,
              payload: {
                calves: [{ sex, tempId: `tmp-${task.animalId}-${d.date}`, stillborn: false }],
              },
            }) as EventDraft,
        })),
      };
  }
}
