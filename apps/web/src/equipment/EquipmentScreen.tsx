import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EQUIPMENT_TYPES, type EquipmentType } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { useRecordError } from '../data/useRecords';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { nextTask, taskLine } from './labels';
import { useEquipment } from './useEquipment';

/** Ekipman listesi: her satırda sıradaki iş; yönetim yeni ekipman ekler. */
export function EquipmentScreen() {
  const { list, records, canManage } = useEquipment();
  const failed = useRecordError((s) => s.failed);
  const navigate = useNavigate();
  const [type, setType] = useState<EquipmentType>('milking_unit');
  const [name, setName] = useState('');
  const [adding, setAdding] = useState(false);

  const add = async () => {
    if (!records) return;
    const label = name.trim() || t(`equipment.type.${type}`);
    const id = records.newEquipmentId();
    const equipment = { id, type, name: label, aliases: [], active: true, maintenancePlans: [] };
    const { server } = await records.saveEquipment(undefined, equipment);
    server.catch(() => useRecordError.getState().set(true));
    navigate(`/ekipman/${id}`);
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('equipment.title')} />
      {failed && (
        <p role="alert" className="t-body text-alarm">
          {t('equipment.error')}
        </p>
      )}
      {list?.length === 0 && <p className="t-body">{t('equipment.none')}</p>}
      <ul className="flex flex-col gap-3">
        {list?.map((record) => {
          const next = nextTask(record);
          return (
            <li key={record.equipment.id}>
              <Link
                to={`/ekipman/${record.equipment.id}`}
                className="block min-h-primary rounded-row bg-surface p-4"
              >
                <span className="t-title block">{record.equipment.name}</span>
                <span className="t-meta block text-steel-text">
                  {!record.equipment.active
                    ? t('equipment.inactive')
                    : next
                      ? taskLine(next)
                      : t('equipment.noTask')}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {canManage && !adding && (
        <BigButton variant="secondary" fullWidth onClick={() => setAdding(true)}>
          {t('equipment.add')}
        </BigButton>
      )}
      {adding && (
        <section className="flex flex-col gap-3">
          <SelectField
            id="equipment-type"
            label={t('equipment.type')}
            value={type}
            onChange={(v) => setType(v as EquipmentType)}
            options={EQUIPMENT_TYPES.map((value) => ({
              value,
              label: t(`equipment.type.${value}`),
            }))}
          />
          <TextField
            id="equipment-name"
            label={t('equipment.name')}
            value={name}
            onChange={setName}
          />
          <BigButton fullWidth onClick={() => void add()}>
            {t('equipment.save')}
          </BigButton>
          <BigButton variant="text" onClick={() => setAdding(false)}>
            {t('settings.profile.cancel')}
          </BigButton>
        </section>
      )}
    </div>
  );
}
