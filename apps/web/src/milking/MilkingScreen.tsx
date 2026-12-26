import { useMemo, useRef, useState } from 'react';
import {
  allowedMilkings,
  findMilkRecord,
  planMilkSession,
  suggestMilking,
  timestampIstanbul,
  todayIstanbul,
  viewSummary,
  type EventOf,
  type MilkCow,
  type MilkingSlot,
  type SessionPlan,
  type Settings,
  type Meter,
} from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { MicButton } from '../components/MicButton';
import { SelectField } from '../components/SelectField';
import { useSummaryState } from '../data/SummaryProvider';
import { reportFailure, useRecords } from '../data/useRecords';
import { dateLabel } from '../today/dates';
import { ScreenHeader } from '../shells/ScreenHeader';
import { t } from '../i18n/t';
import { animalLabel } from '../today/taskText';
import { useRecorder } from '../voice/useRecorder';
import { amountText, kgText, litresText, totalText } from './amount';
import { assignUnmatched, dropEntry } from './collect';
import { MilkingReview } from './MilkingReview';
import { TankEntry } from './TankEntry';
import { useMilkingSession } from './useMilkingSession';

/** Sağım modu: her ifade ayrı parça; ölçümler listede birikir. Kayıt onaydan sonra (5. adım). */
export function MilkingScreen({
  settings,
  meter,
}: {
  settings: Settings;
  meter?: Meter | undefined;
}) {
  const tenantId = useAuth((s) => s.activeTenantId);
  const userId = useAuth((s) => s.user?.uid);
  const records = useRecords();
  const state = useSummaryState();
  const now = timestampIstanbul(new Date());
  const today = todayIstanbul(new Date());
  const summary = state.status === 'ready' ? state.summary : undefined;
  const animals = useMemo(
    () => new Map(summary && viewSummary(summary, today).animals.map((a) => [a.id, a])),
    [summary, today],
  );
  const herd = useMemo(() => (summary ? [...animals.values()] : undefined), [summary, animals]);
  const session = useMilkingSession(tenantId ?? undefined, userId, herd, {
    date: today,
    milking: suggestMilking(now.slice(11, 16), settings.milkingTimes),
  });
  const { collected, date, milking, setCollected } = session;
  const [micError, setMicError] = useState(false);
  const [review, setReview] = useState<{
    existing: EventOf<'milk_session'> | undefined;
    cows: MilkCow[];
  }>();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [result, setResult] = useState<string>();
  const { recording, level, start, stop } = useRecorder((clip) => {
    setResult(undefined);
    void session.add(clip).catch(reportFailure);
  });

  const openReview = async () => {
    if (!records) return;
    try {
      const flagged = collected.measurements
        .map((m) => m.animalId)
        .filter((id) => animals.get(id)?.flags.includes('withdrawal'));
      const context = await records.milkContext(date, flagged);
      setReview({
        existing: findMilkRecord(context.events, 'milk_session', date, milking),
        cows: [...animals.values()].map((a) => ({
          id: a.id,
          stage: a.stage,
          male: a.male,
          milkWithdrawalUntil: context.milkWithdrawal.get(a.id),
        })),
      });
    } catch (e) {
      reportFailure(e);
    }
  };

  const saving = useRef(false);
  const save = async (plan: SessionPlan, edited: boolean) => {
    // İkinci dokunuş ikinci kayıt yazmasın.
    if (!records || saving.current) return;
    saving.current = true;
    const litres = totalText(plan.totalLiters);
    try {
      if (plan.draft) {
        const { replacesEventId, ...rest } = plan.draft;
        const draft = { ...rest, source: 'voice' as const };
        const source = {
          trace: {
            kind: 'voice' as const,
            transcript: session.transcripts.join(' · '),
            toolCalls: session.toolCalls,
          },
          outcome: edited ? ('corrected' as const) : ('confirmed' as const),
          correctedFields: edited ? ['liters'] : [],
        };
        const written = replacesEventId
          ? await records.correctEvent(replacesEventId, draft, source)
          : await records.commitRecord([draft], [], source);
        // Sunucu onayı beklenmez (çevrimdışı); red gelirse uyarı gösterilir.
        void written.server.catch(reportFailure);
      }
      setReview(undefined);
      await session.reset();
      setResult(plan.draft ? t('milking.saved', { litres }) : t('milking.unchanged'));
    } catch (e) {
      reportFailure(e);
    } finally {
      saving.current = false;
    }
  };

  const plan = planMilkSession({
    date: today,
    measurements: collected.measurements,
    cows: [...animals.values()],
    meter,
  });
  const rows = [
    ...plan.rows,
    ...plan.missing.map((animalId) => ({ animalId, liters: undefined, warnings: [] })),
  ];
  const name = (id: string) => {
    const a = animals.get(id);
    return a ? animalLabel(a) : id;
  };

  if (review)
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
        <ScreenHeader title={t('milking.title')} />
        <MilkingReview
          date={date}
          milking={milking}
          measurements={collected.measurements}
          meter={meter}
          existing={review.existing}
          cows={review.cows}
          name={name}
          unresolved={collected.unmatched.length}
          onSave={(p, edited) => void save(p, edited)}
          onBack={() => setReview(undefined)}
        />
      </div>
    );

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('milking.title')} />
      {result && (
        <p role="status" className="t-title">
          {result}
        </p>
      )}
      {session.active && date !== today && (
        <p className="t-body text-alarm">
          {t('milking.session.date', { date: dateLabel(date, today) })}
        </p>
      )}
      <SelectField
        id="milking-slot"
        label={t('milking.slot')}
        value={milking}
        onChange={(v) => session.setMilking(v as MilkingSlot)}
        options={allowedMilkings(settings.milkingsPerDay).map((value) => ({
          value,
          label: t(`milking.slot.${value}`),
        }))}
      />
      <p role="status" className="t-title">
        {t('milking.progress', {
          done: plan.rows.length,
          total: plan.rows.length + plan.missing.length,
          litres: totalText(plan.totalLiters),
        })}
      </p>
      <div className="sticky top-0 z-10 flex flex-col items-center gap-2 bg-ground py-2">
        <MicButton
          state={recording ? 'listening' : 'idle'}
          level={level}
          idleLabel={t('milking.speak')}
          onPress={() => {
            if (recording) stop();
            else void start().then((e) => setMicError(!!e));
          }}
        />
        {micError && (
          <p role="alert" className="t-body text-alarm">
            {t('voice.error.failed')}
          </p>
        )}
        {session.pending > 0 && (
          <p className="t-meta">
            {t(session.online ? 'milking.pending' : 'milking.offline', { n: session.pending })}
          </p>
        )}
        {session.failed && session.online && (
          <div className="flex gap-3">
            <p className="t-body text-alarm">{t('milking.failed')}</p>
            <BigButton variant="text" onClick={session.retry}>
              {t('milking.retry')}
            </BigButton>
            <BigButton variant="text" onClick={() => void session.skip()}>
              {t('milking.skip')}
            </BigButton>
          </div>
        )}
      </div>

      {collected.unmatched.map((u) => (
        <div key={u.id} className="flex flex-col gap-2 rounded-row border-4 border-tag p-3">
          <SelectField
            id={`unmatched-${u.id}`}
            label={t('milking.unmatched', {
              ref: u.ref,
              litres: meter ? kgText(u.liters) : litresText(u.liters),
            })}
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
              <span className="t-body whitespace-nowrap font-bold">✓ {amountText(r)}</span>
            )}
          </li>
        ))}
      </ul>
      {session.active && (
        <>
          <BigButton
            fullWidth
            disabled={session.pending > 0 || collected.measurements.length === 0 || !records}
            onClick={() => void openReview()}
          >
            {t('milking.finish')}
          </BigButton>
          <BigButton
            variant="text"
            onClick={() => {
              if (!confirmDiscard) return setConfirmDiscard(true);
              setConfirmDiscard(false);
              void session.reset();
            }}
          >
            {t(confirmDiscard ? 'milking.discard.confirm' : 'milking.discard')}
          </BigButton>
        </>
      )}
      {/* Ölçüm sürerken tank girişi gösterilmez: iki onay birbirine karışmasın. */}
      {!session.active && <TankEntry />}
    </div>
  );
}
