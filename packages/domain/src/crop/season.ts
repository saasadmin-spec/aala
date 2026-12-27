import { addDays, type ISODate } from '../date';
import { summaryOp, type WriteOp } from '../record/ops';
import { SeasonSchema, type Season } from '../schemas/business';
import type { Task, TaskDraft } from '../schemas/task';
import { syncTasks } from './tasks';

/** Geçmişe dönük sezon girilince bundan eski adımlar için görev açılmaz. */
export const PAST_STEP_DAYS = 14;

/** R-CROP-01: sezon planındaki adımlar ekim tarihine göre görev olur. */
export function seasonTaskDrafts(season: Season, parcelName: string): TaskDraft[] {
  const { sowingDate } = season;
  if (!sowingDate || season.status === 'harvested' || season.status === 'closed') return [];
  return (season.plan ?? []).map((s) => ({
    ruleId: 'R-CROP-01',
    dedupeKey: `R-CROP-01:${season.id}:${s.id}`,
    kind: 'action' as const,
    dueDate: addDays(sowingDate, s.day),
    parcelId: season.parcelId,
    titleKey: 'task.crop01',
    params: { parcel: parcelName, step: s.title, type: s.type },
  }));
}

export const seasonTasks = (seasonId: string, tasks: readonly Task[]) =>
  tasks.filter((t) => t.dedupeKey.startsWith(`R-CROP-01:${seasonId}:`));

export function planSeasonSave(
  input: Season,
  parcelName: string,
  parcelTasks: readonly Task[],
  today: ISODate,
  now: string,
): { season: Season; ops: WriteOp[] } {
  const season = SeasonSchema.parse(JSON.parse(JSON.stringify(input)));
  const sync = syncTasks(
    seasonTasks(season.id, parcelTasks),
    seasonTaskDrafts(season, parcelName),
    now,
    (d) => d.dueDate >= addDays(today, -PAST_STEP_DAYS),
  );
  return {
    season,
    ops: [
      { op: 'set', path: `seasons/${season.id}`, data: { ...season } },
      ...sync.ops,
      ...(sync.summary.length ? [summaryOp(sync.summary, now)] : []),
    ],
  };
}
