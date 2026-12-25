import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { todayIstanbul, viewSummary } from '@suru/domain';
import { StageBadge } from '../components/StageBadge';
import { TextField } from '../components/TextField';
import { useSummaryState } from '../data/SummaryProvider';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { animalLabel } from '../today/taskText';

/** Hayvan listesi: özet dokümanından, ek okuma yok. */
export function AnimalListScreen() {
  const state = useSummaryState();
  const today = todayIstanbul(new Date());
  const [filter, setFilter] = useState('');
  const animals = useMemo(
    () => (state.status === 'ready' ? viewSummary(state.summary, today).animals : []),
    [state, today],
  );
  const needle = filter.trim().toLocaleLowerCase('tr');
  const shown = animals
    .filter((a) => !needle || animalLabel(a).toLocaleLowerCase('tr').includes(needle))
    .sort((a, b) => animalLabel(a).localeCompare(animalLabel(b), 'tr'));

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('animals.title', { count: animals.length })} />
      <TextField id="filter" label={t('animals.search')} value={filter} onChange={setFilter} />
      {state.status === 'ready' && shown.length === 0 && (
        <p className="t-body">{t('animals.none')}</p>
      )}
      <ul className="flex flex-col gap-2">
        {shown.map((a) => (
          <li key={a.id}>
            <Link
              to={`/hayvan/${a.id}`}
              className="flex min-h-primary items-center justify-between gap-3 rounded-row bg-surface p-3"
            >
              <span className="t-title">{animalLabel(a)}</span>
              <StageBadge stage={a.stage} closeUp={a.closeUp ?? false} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
