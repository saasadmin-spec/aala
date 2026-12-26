/** Yalnızca özet dokümanından okuyan raporlar (ek okuma yok). */
import type { SummaryView, TaskView } from '@suru/domain';
import { heiferPipeline, tasksWithPrefix } from '@suru/reports';
import { STAGE_INFO, STAGES } from '../components/stages';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { dateLabel } from '../today/dates';
import { animalLabel, taskTitle } from '../today/taskText';
import { Empty, Row } from './parts';

export function HerdOverview({ view }: { view: SummaryView }) {
  return (
    <>
      <p className="t-title">{t('report.total', { n: view.animals.length })}</p>
      <ul className="flex flex-col gap-2">
        {STAGES.map((s) => (
          <li key={s} className="flex items-center gap-3 rounded-row bg-surface p-3">
            <span aria-hidden="true" className={`h-8 w-3 ${STAGE_INFO[s].bg}`} />
            <span className="t-body flex-1">{t(STAGE_INFO[s].nameKey)}</span>
            <span className="t-title">{view.counts[s]}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function TaskList({ view, tasks, today }: { view: SummaryView; tasks: TaskView[]; today: string }) {
  if (!tasks.length) return <Empty />;
  return (
    <ul className="flex flex-col gap-2">
      {tasks.map((task) => {
        const animal = view.animals.find((a) => a.id === task.animalId);
        return (
          <Row
            key={task.id}
            to={animal ? `/hayvan/${animal.id}` : '/'}
            title={animal ? `${animalLabel(animal)}: ${taskTitle(task)}` : taskTitle(task)}
            note={dateLabel(task.dueDate, today)}
          />
        );
      })}
    </ul>
  );
}

export const ReproCalendar = ({ view, today }: { view: SummaryView; today: string }) => (
  <TaskList view={view} today={today} tasks={tasksWithPrefix(view.openTasks, 'task.repro')} />
);

export const DryOffList = ({ view, today }: { view: SummaryView; today: string }) => (
  <TaskList view={view} today={today} tasks={tasksWithPrefix(view.openTasks, 'task.dry')} />
);

export function HeiferPipeline({ view }: { view: SummaryView }) {
  const heifers = heiferPipeline(view.animals);
  if (!heifers.length) return <Empty />;
  return (
    <ul className="flex flex-col gap-2">
      {heifers.map((a) => (
        <Row
          key={a.id}
          to={`/hayvan/${a.id}`}
          title={animalLabel(a)}
          note={`${t(STAGE_INFO[a.stage].nameKey)} · ${t(`repro.${a.repro}` as TrKey)}`}
        />
      ))}
    </ul>
  );
}
