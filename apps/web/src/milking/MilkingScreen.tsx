import { useMemo, useRef, useState } from 'react';
import { planMilkSession, todayIstanbul, viewSummary } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { MicButton } from '../components/MicButton';
import { SelectField } from '../components/SelectField';
import { useSummaryState } from '../data/SummaryProvider';
import { ScreenHeader } from '../shells/ScreenHeader';
import { t } from '../i18n/t';
import type { TrKey } from '../i18n/tr';
import { animalLabel } from '../today/taskText';
import { interpretClip } from '../voice/interpret';
import { useRecorder } from '../voice/useRecorder';
import {
  assignUnmatched,
  collect,
  dropEntry,
  EMPTY_COLLECTED,
  MILKING_NOTE,
  type Collected,
} from './collect';

const litres = (value: number) => t('milking.litres', { n: value.toLocaleString('tr-TR') });

/** Sağım modu: her ifade ayrı parça; ölçümler listede birikir. Kayıt onaydan sonra (5. adım). */
export function MilkingScreen() {
  const tenantId = useAuth((s) => s.activeTenantId);
  const state = useSummaryState();
  const today = todayIstanbul(new Date());
  const summary = state.status === 'ready' ? state.summary : undefined;
  const animals = useMemo(
    () => new Map(summary && viewSummary(summary, today).animals.map((a) => [a.id, a])),
    [summary, today],
  );
  const [collected, setCollected] = useState<Collected>(EMPTY_COLLECTED);
  const [pending, setPending] = useState(0);
  const [error, setError] = useState<TrKey>();
  // Parçalar sırayla yorumlanır: sonradan söylenen değer geçerli kalsın.
  const chain = useRef(Promise.resolve());
  const herd = useRef(animals);
  herd.current = animals;

  const onClip = (clip: Blob) => {
    if (!tenantId) return;
    setError(undefined);
    setPending((n) => n + 1);
    chain.current = chain.current.then(async () => {
      try {
        const { actions } = await interpretClip(tenantId, clip, [...herd.current.values()], today, [
          MILKING_NOTE,
        ]);
        setCollected((c) => collect(c, actions));
      } catch (e) {
        console.error('[sağım]', e);
        setError(navigator.onLine ? 'voice.error.failed' : 'voice.error.offline');
      } finally {
        setPending((n) => n - 1);
      }
    });
  };
  const { recording, level, start, stop } = useRecorder(onClip);

  const plan = planMilkSession({
    date: today,
    measurements: collected.measurements,
    cows: [...animals.values()],
  });
  const rows = [
    ...plan.rows,
    ...plan.missing.map((animalId) => ({ animalId, liters: undefined, warnings: [] })),
  ];
  const name = (id: string) => {
    const a = animals.get(id);
    return a ? animalLabel(a) : id;
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('milking.title')} />
      <p role="status" className="t-title">
        {t('milking.progress', {
          done: plan.rows.length,
          total: plan.rows.length + plan.missing.length,
          litres: plan.totalLiters.toLocaleString('tr-TR'),
        })}
      </p>
      <div className="sticky top-0 z-10 flex flex-col items-center gap-2 bg-ground py-2">
        <MicButton
          state={recording ? 'listening' : 'idle'}
          level={level}
          idleLabel={t('milking.speak')}
          onPress={() => {
            if (recording) stop();
            else void start().then((e) => e && setError('voice.error.failed'));
          }}
        />
        {pending > 0 && <p className="t-meta">{t('milking.pending', { n: pending })}</p>}
        {error && (
          <p role="alert" className="t-body text-alarm">
            {t(error)}
          </p>
        )}
      </div>

      {collected.unmatched.map((u) => (
        <div key={u.id} className="flex flex-col gap-2 rounded-row border-4 border-tag p-3">
          <SelectField
            id={`unmatched-${u.id}`}
            label={t('milking.unmatched', { ref: u.ref, litres: litres(u.liters) })}
            value=""
            onChange={(id) => setCollected((c) => assignUnmatched(c, u.id, id))}
            options={[
              { value: '', label: t('form.choose') },
              ...[...animals]
                .filter(([, a]) => !a.male)
                .map(([value, a]) => ({
                  value,
                  label: animalLabel(a),
                })),
            ]}
          />
          <BigButton variant="text" onClick={() => setCollected((c) => dropEntry(c, u.id))}>
            {t('milking.drop')}
          </BigButton>
        </div>
      ))}
      {collected.ignored.map((i) => (
        <div
          key={i.id}
          className="flex items-center justify-between gap-3 rounded-row bg-surface p-3"
        >
          <p className="t-body">{t('milking.ignored', { said: i.text || '?' })}</p>
          <BigButton variant="text" onClick={() => setCollected((c) => dropEntry(c, i.id))}>
            {t('milking.drop')}
          </BigButton>
        </div>
      ))}

      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li
            key={r.animalId}
            data-measured={r.liters !== undefined}
            className="flex items-center justify-between gap-3 rounded-row bg-surface p-4"
          >
            <span className="flex flex-col">
              <span className="t-title">{name(r.animalId)}</span>
              {r.warnings.map((w) => (
                <span key={w} className="t-meta text-alarm">
                  {t(`milking.warning.${w}`)}
                </span>
              ))}
            </span>
            {r.liters === undefined ? (
              <span className="t-meta text-steel-text">{t('milking.waiting')}</span>
            ) : (
              <span className="t-title">✓ {litres(r.liters)}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
