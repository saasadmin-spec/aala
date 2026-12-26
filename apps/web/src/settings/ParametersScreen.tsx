import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { doc, updateDoc } from 'firebase/firestore';
import {
  can,
  PARAMETER_GROUPS,
  parameterRange,
  planParameterChange,
  type ParameterChange,
  type ParameterGroup,
  type ParameterKey,
  type Settings,
} from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { TextField } from '../components/TextField';
import { runDailyMaintenance } from '../data/dailyMaintenance';
import { readSettings } from '../data/reads';
import { db } from '../firebase/client';
import { countWrites } from '../firebase/readCounter';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';

const shown = (n: number) => String(n).replace('.', ',');

/** Hesaplarda kullanılan sayılar. Yalnızca işletme sahibi; kayıt onaydan sonra. */
export function ParametersScreen() {
  const tenantId = useAuth((s) => s.activeTenantId);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const [settings, setSettings] = useState<Settings>();
  const [edits, setEdits] = useState<Partial<Record<ParameterKey, string>>>({});
  const [confirming, setConfirming] = useState<ParameterChange[]>();
  const [result, setResult] = useState<'saved' | 'error'>();

  useEffect(() => {
    if (tenantId) void readSettings(db, tenantId).then(setSettings, () => setResult('error'));
  }, [tenantId]);

  if (!tenantId || !role || !can(role, 'tenant.update')) return <Navigate to="/ayarlar" replace />;

  const plan = settings && planParameterChange(settings, edits);

  const save = (changes: ParameterChange[]) => {
    const fields = Object.fromEntries(changes.map((c) => [`settings.${c.key}`, c.to]));
    // Sunucu onayı beklenmez (çevrimdışı); red gelirse uyarı gösterilir.
    updateDoc(doc(db, `tenants/${tenantId}`), fields).catch(() => setResult('error'));
    countWrites(1, 'tenants');
    setSettings({ ...settings!, ...Object.fromEntries(changes.map((c) => [c.key, c.to])) });
    setEdits({});
    setConfirming(undefined);
    setResult('saved');
    // Açık görevlerin günleri yeni değerlere göre güncellenir; çevrimdışıysa yarınki bakımda.
    void runDailyMaintenance({ db, tenantId, canWrite: true, force: true }).catch(console.error);
  };

  const label = (key: ParameterKey) => t(`param.${key}`);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('param.title')} />
      {result && (
        <p role={result === 'error' ? 'alert' : 'status'} className="t-title">
          {t(`param.${result}`)}
        </p>
      )}
      {!settings && !result && <p className="t-body">{t('today.loading')}</p>}
      {confirming ? (
        <>
          <h2 className="t-title">{t('settings.profile.confirmTitle')}</h2>
          <ul className="flex flex-col gap-3">
            {confirming.map((c) => (
              <li key={c.key} className="t-body rounded-row bg-surface p-4">
                {label(c.key)}: {shown(c.from)} → {shown(c.to)}
              </li>
            ))}
          </ul>
          <BigButton fullWidth onClick={() => save(confirming)}>
            {t('settings.profile.confirm')}
          </BigButton>
          <BigButton variant="text" onClick={() => setConfirming(undefined)}>
            {t('settings.profile.cancel')}
          </BigButton>
        </>
      ) : (
        settings && (
          <>
            <p className="t-meta text-steel-text">{t('param.hint')}</p>
            {(Object.keys(PARAMETER_GROUPS) as ParameterGroup[]).map((group) => (
              <section key={group} className="flex flex-col gap-3">
                <h2 className="t-title">{t(`param.group.${group}`)}</h2>
                {PARAMETER_GROUPS[group].map((key) => {
                  const range = parameterRange(key);
                  const bad = plan?.invalid.includes(key);
                  return (
                    <div key={key} className="flex flex-col gap-1">
                      <TextField
                        id={`param-${key}`}
                        label={label(key)}
                        inputMode="decimal"
                        value={edits[key] ?? shown(settings[key])}
                        onChange={(v) => {
                          setResult(undefined);
                          setEdits((e) => ({ ...e, [key]: v }));
                        }}
                      />
                      <p className={`t-meta ${bad ? 'text-alarm' : 'text-steel-text'}`}>
                        {t('param.range', {
                          min: shown(range.min),
                          max: shown(range.max),
                          fallback: shown(range.fallback),
                        })}
                      </p>
                    </div>
                  );
                })}
              </section>
            ))}
            <BigButton
              fullWidth
              disabled={!plan || plan.changes.length === 0 || plan.invalid.length > 0}
              onClick={() => setConfirming(plan!.changes)}
            >
              {t('param.review')}
            </BigButton>
          </>
        )
      )}
    </div>
  );
}
