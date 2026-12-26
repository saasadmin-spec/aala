import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  can,
  PRICE_KINDS,
  timestampIstanbul,
  todayIstanbul,
  toPrice,
  type Price,
  type PriceFields,
  type PriceRecord,
} from '@suru/domain';
import { useAuth } from '../auth';
import { BigButton } from '../components/BigButton';
import { SelectField } from '../components/SelectField';
import { TextField } from '../components/TextField';
import { addPrice, readPrices, voidPrice } from '../data/prices';
import { db } from '../firebase/client';
import { t } from '../i18n/t';
import { ScreenHeader } from '../shells/ScreenHeader';
import { dateLabel } from '../today/dates';

const money = (p: Price) =>
  t('price.amount', {
    n: p.unitPrice.toLocaleString('tr-TR', { maximumFractionDigits: 2 }),
    unit: t(`price.unit.${p.unit}`),
  });

/** Süt satış ve yem alış fiyatları, geçerlilik tarihiyle. Silinmez; iptal edilir. */
export function PricesScreen() {
  const tenantId = useAuth((s) => s.activeTenantId);
  const userId = useAuth((s) => s.user?.uid);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const today = todayIstanbul(new Date());
  const empty: PriceFields = {
    kind: 'milk_sale',
    item: '',
    unit: 'kg',
    price: '',
    validFrom: today,
  };
  const [fields, setFields] = useState<PriceFields>(empty);
  const [list, setList] = useState<PriceRecord[]>();
  const [pending, setPending] = useState<Price>();
  const [voiding, setVoiding] = useState<string>();
  const [failed, setFailed] = useState(false);
  const readable = !!role && can(role, 'finance.read');

  useEffect(() => {
    if (tenantId && readable) void readPrices(db, tenantId).then(setList, () => setFailed(true));
  }, [tenantId, readable]);

  if (!tenantId || !userId || !role || !readable) return <Navigate to="/ayarlar" replace />;
  const writable = can(role, 'finance.write');
  const set = (patch: Partial<PriceFields>) => setFields((f) => ({ ...f, ...patch }));
  const now = () => timestampIstanbul(new Date());
  const draft = toPrice(fields, { createdBy: userId, createdAt: now() });
  const title = (p: Price) => p.item ?? t('price.kind.milk_sale');

  const save = (price: Price) => {
    const { record, server } = addPrice(db, tenantId, price);
    server.catch(() => setFailed(true));
    setList((l) => [record, ...(l ?? [])].sort((a, b) => b.validFrom.localeCompare(a.validFrom)));
    setPending(undefined);
    setFields(empty);
  };

  const cancel = (id: string) => {
    if (voiding !== id) return setVoiding(id);
    const by = { voidedAt: now(), voidedBy: userId };
    voidPrice(db, tenantId, id, by).catch(() => setFailed(true));
    setList((l) => l?.map((p) => (p.id === id ? { ...p, ...by } : p)));
    setVoiding(undefined);
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-4 px-gutter py-4">
      <ScreenHeader title={t('price.title')} />
      {failed && (
        <p role="alert" className="t-body text-alarm">
          {t('param.error')}
        </p>
      )}
      {writable && !pending && (
        <section className="flex flex-col gap-3">
          <SelectField
            id="price-kind"
            label={t('price.kind')}
            value={fields.kind}
            onChange={(v) => set({ kind: v as PriceFields['kind'] })}
            options={PRICE_KINDS.map((value) => ({ value, label: t(`price.kind.${value}`) }))}
          />
          {fields.kind === 'feed_purchase' && (
            <>
              <TextField
                id="price-item"
                label={t('price.item')}
                value={fields.item}
                onChange={(item) => set({ item })}
              />
              <SelectField
                id="price-unit"
                label={t('price.unit')}
                value={fields.unit}
                onChange={(v) => set({ unit: v as PriceFields['unit'] })}
                options={(['kg', 'ton'] as const).map((value) => ({
                  value,
                  label: t(`price.unit.${value}`),
                }))}
              />
            </>
          )}
          <TextField
            id="price-value"
            label={t('price.value')}
            inputMode="decimal"
            value={fields.price}
            onChange={(price) => set({ price })}
          />
          <TextField
            id="price-from"
            type="date"
            label={t('price.from')}
            value={fields.validFrom}
            onChange={(validFrom) => set({ validFrom })}
          />
          <BigButton fullWidth disabled={!draft} onClick={() => setPending(draft)}>
            {t('price.review')}
          </BigButton>
        </section>
      )}
      {pending && (
        <section className="flex flex-col gap-3">
          <p className="t-title rounded-row bg-surface p-4">
            {title(pending)}: {money(pending)} · {dateLabel(pending.validFrom, today)}
          </p>
          <BigButton fullWidth onClick={() => save(pending)}>
            {t('settings.profile.confirm')}
          </BigButton>
          <BigButton variant="text" onClick={() => setPending(undefined)}>
            {t('settings.profile.cancel')}
          </BigButton>
        </section>
      )}
      <h2 className="t-title">{t('price.history')}</h2>
      {list?.length === 0 && <p className="t-body">{t('price.none')}</p>}
      <ul className="flex flex-col gap-2">
        {list?.map((p) => (
          <li key={p.id} className="flex flex-col gap-1 rounded-row bg-surface p-4">
            <span className={`t-title ${p.voidedAt ? 'text-steel-text line-through' : ''}`}>
              {title(p)}: {money(p)}
            </span>
            <span className="t-meta text-steel-text">
              {t('price.since', { date: dateLabel(p.validFrom, today) })}
              {p.voidedAt ? ` · ${t('price.voided')}` : ''}
            </span>
            {writable && !p.voidedAt && (
              <BigButton variant="text" onClick={() => cancel(p.id)} className="-ml-6 self-start">
                {t(voiding === p.id ? 'price.void.confirm' : 'price.void')}
              </BigButton>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
