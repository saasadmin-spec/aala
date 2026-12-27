import { todayList, type ISODate, type SummaryView, type TaskView } from '@suru/domain';
import { TaskCard } from '../components/TaskCard';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { dateParts } from './dates';
import { animalLabel, taskTitle } from './taskText';

interface Props {
  view: SummaryView;
  today: ISODate;
  onDone: (task: TaskView) => void;
  onSnooze: (task: TaskView) => void;
  onOpenAnimal: (animalId: string) => void;
  onOpenEquipment: (equipmentId: string) => void;
  onOpenParcel: (parcelId: string) => void;
}

/** Gecikmiş → bugün → 7 gün içinde. Ekipman görevleri de aynı listededir. */
export function TodayList(props: Props) {
  const { view, today, onDone, onSnooze, onOpenAnimal, onOpenEquipment, onOpenParcel } = props;
  const tasks = [...view.openTasks, ...view.equipmentDue].sort((a, b) =>
    a.dueDate.localeCompare(b.dueDate),
  );
  const list = todayList(tasks, today);
  const animals = new Map(view.animals.map((a) => [a.id, a]));
  const sections: [TrKey, TaskView[]][] = [
    ['today.overdue', list.overdue],
    ['today.today', list.today],
    ['today.upcoming', list.upcoming],
  ];
  if (sections.every(([, items]) => items.length === 0))
    return <p className="t-title py-4">{t('today.empty')}</p>;
  return (
    <>
      {sections.map(
        ([key, items]) =>
          items.length > 0 && (
            <section key={key} className="flex flex-col gap-2" aria-label={t(key)}>
              <h2 className="t-title">{t(key)}</h2>
              {items.map((task) => {
                const animal = task.animalId ? animals.get(task.animalId) : undefined;
                const { day, month } = dateParts(task.dueDate);
                const { equipmentId, parcelId } = task;
                return (
                  <TaskCard
                    key={task.id}
                    day={day}
                    monthLabel={month}
                    title={taskTitle(task)}
                    status={task.dueDate < today ? 'overdue' : 'normal'}
                    urgent={list.urgentIds.includes(task.id)}
                    onDone={() => onDone(task)}
                    onSnooze={() => onSnooze(task)}
                    {...(animal && {
                      animalLabel: animalLabel(animal),
                      onOpen: () => onOpenAnimal(animal.id),
                    })}
                    {...(equipmentId !== undefined && {
                      animalLabel: String(task.params.equipment),
                      onOpen: () => onOpenEquipment(equipmentId),
                    })}
                    {...(parcelId !== undefined && {
                      animalLabel: String(task.params.parcel),
                      onOpen: () => onOpenParcel(parcelId),
                    })}
                  />
                );
              })}
            </section>
          ),
      )}
    </>
  );
}
