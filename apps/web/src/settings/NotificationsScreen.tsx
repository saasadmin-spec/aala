import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { PUSH_OFF, PUSH_SLOTS, slotOf, type Push } from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { currentPushEnv, enablePush, pushSupport, readPush, setPushSlot } from '../data/push';
import { readSettings } from '../data/reads';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';

/** Kişinin kendi bildirim tercihi: günde tek özet, seçtiği saatte. */
export function NotificationsScreen() {
  const userId = useAuth((s) => s.user?.uid);
  const tenantId = useAuth((s) => s.activeTenantId);
  const [push, setPush] = useState<Push>();
  const [slot, setSlot] = useState('07:30');
  const [result, setResult] = useState<'saved' | 'error'>();
  const [busy, setBusy] = useState(false);
  const support = pushSupport(currentPushEnv());

  useEffect(() => {
    if (!userId || !tenantId) return;
    void Promise.all([readPush(db, userId), readSettings(db, tenantId)]).then(
      ([current, settings]) => {
        setPush(current);
        const saved = current.slot !== PUSH_OFF ? current.slot : undefined;
        setSlot(saved ?? slotOf(settings.notificationTime));
      },
      () => setResult('error'),
    );
  }, [userId, tenantId]);

  if (!userId) return <Navigate to="/ayarlar" replace />;
  const on = !!push?.slot && push.slot !== PUSH_OFF;

  const run = async (work: () => Promise<Push | undefined>) => {
    setBusy(true);
    setResult(undefined);
    try {
      const next = await work();
      if (next) setPush(next);
      setResult(next ? 'saved' : 'error');
    } catch (e) {
      console.error(e);
      setResult('error');
    }
    setBusy(false);
  };
  const enable = () =>
    run(async () =>
      (await enablePush(db, userId, slot, push ?? {})) ? readPush(db, userId) : undefined,
    );
  const change = (next: string) => {
    setSlot(next);
    if (on) void run(async () => (await setPushSlot(db, userId, next), { ...push, slot: next }));
  };
  const disable = () =>
    run(async () => (await setPushSlot(db, userId, PUSH_OFF), { ...push, slot: PUSH_OFF }));

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('notify.screen.title')} />
      <p className="t-body">{t('notify.screen.body')}</p>
      {support !== 'ready' && (
        <p className="t-body rounded-row bg-surface p-4">{t(`notify.support.${support}`)}</p>
      )}
      {push && support === 'ready' && (
        <>
          <p className="t-title">{t(on ? 'notify.on' : 'notify.off')}</p>
          <SelectField
            id="notify-time"
            label={t('notify.time')}
            value={slot}
            onChange={change}
            options={PUSH_SLOTS.map((value) => ({ value, label: value }))}
          />
          {/* Açıkken de düğme durur: aynı hesabın başka telefonu eklenebilsin. */}
          <BigButton fullWidth disabled={busy} onClick={() => void enable()}>
            {t(on ? 'notify.addDevice' : 'notify.enable')}
          </BigButton>
          {on && (
            <BigButton variant="text" disabled={busy} onClick={() => void disable()}>
              {t('notify.disable')}
            </BigButton>
          )}
        </>
      )}
      {result && (
        <p role={result === 'error' ? 'alert' : 'status'} className="t-title">
          {t(result === 'saved' ? 'param.saved' : 'notify.error')}
        </p>
      )}
    </div>
  );
}
