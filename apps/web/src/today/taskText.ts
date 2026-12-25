import type { AnimalView, TaskView } from '@suru/domain';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';

export const taskTitle = (task: Pick<TaskView, 'titleKey' | 'params'>): string =>
  t(task.titleKey as TrKey, task.params);

/** "Sarıkız (0101)"; adı ya da küpesi olmayan buzağı için yedek metin. */
export function animalLabel(animal: Pick<AnimalView, 'name' | 'tag'>): string {
  if (animal.name && animal.tag) return `${animal.name} (${animal.tag})`;
  return animal.name ?? animal.tag ?? t('animal.untagged');
}
