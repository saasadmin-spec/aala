import { todayIstanbul, type EquipmentEvent, type EquipmentRecord, type Task } from '@suru/domain';
import { t } from '../i18n/t';
import { dateLabel } from '../today/dates';
import { taskTitle } from '../today/taskText';

/** Açık görevlerin en yakın vadelisi. */
export const openTasks = (record: EquipmentRecord): Task[] =>
  record.tasks
    .filter((task) => task.status === 'open' || task.status === 'snoozed')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

export const nextTask = (record: EquipmentRecord): Task | undefined => openTasks(record)[0];

export const taskLine = (task: Task): string =>
  `${taskTitle(task)}: ${dateLabel(task.dueDate, todayIstanbul(new Date()))}`;

export const hoursText = (hours: number): string => hours.toLocaleString('tr-TR');

export function eventLine(record: EquipmentRecord, event: EquipmentEvent): string {
  const hours = event.hours === undefined ? '' : hoursText(event.hours);
  if (event.type === 'breakdown') return t('equipment.event.breakdown');
  if (event.type === 'hour_meter') return t('equipment.event.hours', { hours });
  const plan = record.equipment.maintenancePlans.find((p) => p.id === event.planId);
  return plan ? t('equipment.event.done', { plan: plan.title }) : t('equipment.event.repair');
}
