import { useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { todayIstanbul, type Equipment, type MaintenancePlan } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import type { EventDraft } from '../data/records';
import { useRecordError } from '../data/useRecords';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { dateLabel } from '../today/dates';
import { eventLine, hoursText, openTasks, taskLine } from './labels';
import { PlanForm } from './PlanForm';
import { RecordForm, type RecordKind } from './RecordForm';
import { useEquipment } from './useEquipment';

const RECORDS: RecordKind[] = ['maintenance_done', 'breakdown', 'hour_meter'];
const HISTORY = 15;

type Editing = { plan: MaintenancePlan | undefined; newId: string };

export function EquipmentDetail() {
  const { id } = useParams();
  const { list, run, records, canManage, canRecord } = useEquipment();
  const failed = useRecordError((s) => s.failed);
  const [recording, setRecording] = useState<RecordKind>();
  const [editing, setEditing] = useState<Editing>();
  const [voiding, setVoiding] = useState<string>();

  if (!list) return null;
  const record = list.find((r) => r.equipment.id === id);
  if (!record || !records) return <Navigate to="/ekipman" replace />;
  const { equipment } = record;
  const today = todayIstanbul(new Date());

  const save = (patch: Partial<Equipment>) => {
    setEditing(undefined);
    void run(records.saveEquipment(record, { ...equipment, ...patch }));
  };
  const savePlan = (plan: MaintenancePlan) => {
    const others = equipment.maintenancePlans.filter((p) => p.id !== plan.id);
    save({ maintenancePlans: [...others, plan] });
  };
  const addRecord = (draft: EventDraft) => {
    setRecording(undefined);
    void run(records.commitRecord([draft]));
  };
  const cancel = (eventId: string) => {
    if (voiding !== eventId) return setVoiding(eventId);
    setVoiding(undefined);
    void run(records.voidEvent(eventId));
  };

  const history = [...record.recent].sort((a, b) => b.date.localeCompare(a.date)).slice(0, HISTORY);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={equipment.name} />
      {failed && (
        <p role="alert" className="t-body text-alarm">
          {t('equipment.error')}
        </p>
      )}
      {equipment.hourMeter && (
        <p className="t-body">
          {t('equipment.meter', {
            hours: hoursText(equipment.hourMeter.hours),
            date: dateLabel(equipment.hourMeter.asOf, today),
          })}
        </p>
      )}
      {openTasks(record).map((task) => (
        <p key={task.id} className="t-body rounded-row bg-surface p-4 font-bold">
          {taskLine(task)}
        </p>
      ))}

      {recording && (
        <RecordForm
          record={record}
          kind={recording}
          onSave={addRecord}
          onCancel={() => setRecording(undefined)}
        />
      )}
      {canRecord && !recording && !editing && (
        <div className="flex flex-col gap-3">
          {RECORDS.map((kind) => (
            <BigButton
              key={kind}
              fullWidth
              variant={kind === 'maintenance_done' ? 'primary' : 'secondary'}
              onClick={() => setRecording(kind)}
            >
              {t(`equipment.record.${kind}`)}
            </BigButton>
          ))}
        </div>
      )}

      {editing ? (
        <PlanForm
          type={equipment.type}
          plan={editing.plan}
          newId={editing.newId}
          onSave={savePlan}
          onCancel={() => setEditing(undefined)}
          {...(editing.plan && {
            onRemove: () =>
              save({
                maintenancePlans: equipment.maintenancePlans.filter(
                  (p) => p.id !== editing.plan?.id,
                ),
              }),
          })}
        />
      ) : (
        !recording && (
          <section className="flex flex-col gap-2">
            <h2 className="t-title">{t('equipment.plan')}</h2>
            {equipment.maintenancePlans.length === 0 && (
              <p className="t-body">{t('equipment.plan.none')}</p>
            )}
            <ul className="flex flex-col gap-2">
              {equipment.maintenancePlans.map((plan) => (
                <li key={plan.id} className="flex flex-col rounded-row bg-surface p-4">
                  <span className="t-body font-bold">{plan.title}</span>
                  <span className="t-meta flex gap-3 text-steel-text">
                    {plan.intervalDays && (
                      <span>{t('equipment.every.days', { n: plan.intervalDays })}</span>
                    )}
                    {plan.intervalHours && (
                      <span>
                        {t('equipment.every.hours', { n: hoursText(plan.intervalHours) })}
                      </span>
                    )}
                  </span>
                  {canManage && (
                    <button
                      type="button"
                      className="t-body min-h-touch self-start underline"
                      onClick={() => setEditing({ plan, newId: plan.id })}
                    >
                      {t('equipment.plan.edit')}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {canManage && (
              <BigButton
                variant="secondary"
                fullWidth
                onClick={() => setEditing({ plan: undefined, newId: records.newEquipmentId() })}
              >
                {t('equipment.plan.add')}
              </BigButton>
            )}
          </section>
        )
      )}

      {!recording && !editing && (
        <section className="flex flex-col gap-2">
          <h2 className="t-title">{t('equipment.history')}</h2>
          {history.length === 0 && <p className="t-body">{t('equipment.history.none')}</p>}
          <ul className="flex flex-col gap-2">
            {history.map((event) => (
              <li key={event.id} className="flex flex-col rounded-row bg-surface p-4">
                <span className="t-body">{eventLine(record, event)}</span>
                <span className="t-meta text-steel-text">{dateLabel(event.date, today)}</span>
                {canRecord && (
                  <button
                    type="button"
                    className="t-body min-h-touch self-start underline"
                    onClick={() => cancel(event.id)}
                  >
                    {t(voiding === event.id ? 'equipment.void.confirm' : 'equipment.void')}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {canManage && (
            <BigButton variant="text" onClick={() => save({ active: !equipment.active })}>
              {t(equipment.active ? 'equipment.deactivate' : 'equipment.activate')}
            </BigButton>
          )}
        </section>
      )}
    </div>
  );
}
