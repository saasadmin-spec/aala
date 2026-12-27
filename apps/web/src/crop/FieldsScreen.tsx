import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { can, type Parcel } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { newParcelId, readParcels, saveParcel } from '../data/crop';
import { useModules } from '../data/useModules';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { ParcelForm } from './ParcelForm';

export function FieldsScreen() {
  const tenantId = useAuth((s) => s.activeTenantId);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const modules = useModules();
  const navigate = useNavigate();
  const [parcels, setParcels] = useState<Parcel[]>();
  const [adding, setAdding] = useState<string>();
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const enabled = modules?.crop === true;

  useEffect(() => {
    if (tenantId && enabled) readParcels(db, tenantId).then(setParcels, fail);
  }, [tenantId, enabled, fail]);

  if (!tenantId || !role || modules?.crop === false) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('parcel.title')} />
      {failed && (
        <p role="alert" className="t-body text-alarm">
          {t('param.error')}
        </p>
      )}
      {parcels?.length === 0 && !adding && <p className="t-body">{t('parcel.none')}</p>}
      {!adding && (
        <ul className="flex flex-col gap-3">
          {parcels?.map((p) => (
            <li key={p.id}>
              <Link
                to={`/tarla/${p.id}`}
                className="flex min-h-primary flex-col justify-center rounded-row bg-surface p-4"
              >
                <span className="t-title">{p.name}</span>
                <span className="t-meta text-steel-text">
                  {t('parcel.decare', { n: p.areaDecare.toLocaleString('tr-TR') })} ·{' '}
                  {t(`parcel.ownership.${p.ownership}`)}
                  {!p.active && ` · ${t('parcel.status.passive')}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {can(role, 'parcel.write') && parcels && !adding && (
        <BigButton fullWidth onClick={() => setAdding(newParcelId(db, tenantId))}>
          {t('parcel.add')}
        </BigButton>
      )}
      {adding && parcels && (
        <ParcelForm
          id={adding}
          onCancel={() => setAdding(undefined)}
          onSave={(parcel) => {
            const saved = saveParcel(db, tenantId, parcels, parcel);
            saved.server.catch(fail);
            navigate(`/tarla/${saved.parcel.id}`, { state: { parcel: saved.parcel } });
          }}
        />
      )}
    </div>
  );
}
