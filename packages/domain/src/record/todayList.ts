import { addDays, type ISODate } from '../date';
import type { TaskView } from '../summary';

/** Bugün listesinde ileriye bakılan gün. */
export const TODAY_AHEAD_DAYS = 7;
/** docs/09: kızıl ekranda en fazla iki öğede görünür. */
export const URGENT_LIMIT = 2;

export interface TodayList {
  overdue: TaskView[];
  today: TaskView[];
  upcoming: TaskView[];
  /** Kızıl gösterilecek görevler: önce gecikmiş uyarılar, sonra en eski gecikenler. */
  urgentIds: string[];
}

/** `tasks` vadeye göre sıralı gelir (`viewSummary`). */
export function todayList(tasks: readonly TaskView[], today: ISODate): TodayList {
  const until = addDays(today, TODAY_AHEAD_DAYS);
  const overdue = tasks.filter((t) => t.dueDate < today);
  const urgent = [...overdue].sort(
    (a, b) => Number(b.kind === 'warning') - Number(a.kind === 'warning'),
  );
  return {
    overdue,
    today: tasks.filter((t) => t.dueDate === today),
    upcoming: tasks.filter((t) => t.dueDate > today && t.dueDate <= until),
    urgentIds: urgent.slice(0, URGENT_LIMIT).map((t) => t.id),
  };
}
