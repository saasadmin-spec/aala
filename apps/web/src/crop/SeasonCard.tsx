import { useState } from 'react';
import {
  addDays,
  emptyFieldInput,
  type DomainEvent,
  type FeedItem,
  type FieldInput,
  type Season,
} from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { t } from '../i18n/t';
import { dateLabel } from '../today/dates';
import { FieldForm } from './FieldForm';
import { PlanEditor } from './PlanEditor';
import { cropLabel } from './SeasonForm';

interface Props {
  season: Season;
  events: readonly DomainEvent[];
  feeds: readonly FeedItem[];
  today: string;
  writable: boolean;
  manage: boolean;
  money: boolean;
  onRecord: (input: FieldInput) => void;
  onVoid: (event: DomainEvent) => void;
  onSave: (season: Season) => void;
  onClose: () => void;
}

export function SeasonCard(props: Props) {
  const { season, events, today, writable, manage } = props;
  const [mode, setMode] = useState<'view' | 'record' | 'plan' | 'close'>('view');
  const [confirmVoid, setConfirmVoid] = useState<string>();
  const mine = events.filter((e) => e.seasonId === season.id);
  const closed = season.status === 'closed';
  const harvested = mine.some((e) => e.type === 'harvest');
  const detail = (e: DomainEvent) => {
    const p = e.payload as Record<string, string | number | undefined>;
    const name = p.product ?? p.method ?? p.service ?? p.crop;
    const amount =
      p.quantity !== undefined
        ? `${p.quantity.toLocaleString('tr-TR')} ${t(`field.unit.${p.unit}` as 'field.unit.kg')}`
        : undefined;
    return [name === season.crop ? undefined : name, amount].filter(Boolean).join(' · ');
  };

  return (
    <article className="flex flex-col gap-2 rounded-row bg-surface p-4">
      <h3 className="t-title">
        {cropLabel(season.crop)} · {season.year}
      </h3>
      <p className="t-meta text-steel-text">
        {t(`season.status.${season.status}`)} ·{' '}
        {t('parcel.decare', { n: season.areaDecare.toLocaleString('tr-TR') })}
        {season.sowingDate &&
          ` · ${t('season.sown', { date: dateLabel(season.sowingDate, today) })}`}
      </p>
      {mode === 'view' && (
        <>
          {!closed && !!season.plan?.length && season.sowingDate && (
            <ul className="t-meta text-steel-text">
              {season.plan.map((s) => (
                <li key={s.id}>
                  {dateLabel(addDays(season.sowingDate!, s.day), today)} · {s.title}
                </li>
              ))}
            </ul>
          )}
          <ul className="flex flex-col divide-y divide-line">
            {mine.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                <span className="t-body">
                  {dateLabel(e.date, today)} · {t(`field.type.${e.type as 'sowing'}`)}
                  {detail(e) && ` · ${detail(e)}`}
                </span>
                {manage && !closed && (
                  <BigButton
                    variant="text"
                    className="shrink-0 whitespace-nowrap"
                    onClick={() => (confirmVoid === e.id ? props.onVoid(e) : setConfirmVoid(e.id))}
                  >
                    {confirmVoid === e.id ? t('sheet.confirm') : t('price.void')}
                  </BigButton>
                )}
              </li>
            ))}
          </ul>
          {writable && !closed && (
            <BigButton fullWidth onClick={() => setMode('record')}>
              {t('field.add')}
            </BigButton>
          )}
          {manage && !closed && (
            <BigButton variant="secondary" fullWidth onClick={() => setMode('plan')}>
              {t('season.plan.edit')}
            </BigButton>
          )}
          {manage && !closed && harvested && (
            <BigButton variant="text" onClick={() => setMode('close')}>
              {t('season.close')}
            </BigButton>
          )}
        </>
      )}
      {mode === 'record' && (
        <FieldForm
          initial={emptyFieldInput(today)}
          season={season}
          events={events}
          feeds={props.feeds}
          money={props.money}
          today={today}
          submitLabel={t('field.save')}
          onCancel={() => setMode('view')}
          onSubmit={(input) => {
            props.onRecord(input);
            setMode('view');
          }}
        />
      )}
      {mode === 'plan' && (
        <PlanEditor
          season={season}
          onCancel={() => setMode('view')}
          onSave={(next) => {
            props.onSave(next);
            setMode('view');
          }}
        />
      )}
      {mode === 'close' && (
        <>
          <p className="t-body">{t('season.close.hint')}</p>
          <BigButton
            fullWidth
            onClick={() => {
              props.onClose();
              setMode('view');
            }}
          >
            {t('sheet.confirm')}
          </BigButton>
          <BigButton variant="text" onClick={() => setMode('view')}>
            {t('settings.profile.cancel')}
          </BigButton>
        </>
      )}
    </article>
  );
}
