import { useState } from 'react';
import { addMonths, parseAmount, type Lease, type Parcel } from '@suru/domain';
import { BigButton } from '../components/BigButton';
import { TextField } from '../components/TextField';
import { money } from '../finance/money';
import { t } from '../i18n/t';
import { dateLabel } from '../today/dates';

interface Props {
  parcel: Parcel;
  leases: readonly Lease[];
  today: string;
  writable: boolean;
  newId: () => string;
  onSave: (lease: Lease) => void;
  onPay: (lease: Lease, index: number) => void;
}

/** Kira sözleşmesi ve taksitleri; yalnızca finans yetkisi olanlar görür. */
export function LeaseSection({ parcel, leases, today, writable, newId, onSave, onPay }: Props) {
  const [adding, setAdding] = useState(false);
  const [lessor, setLessor] = useState('');
  const [amount, setAmount] = useState('');
  const [due, setDue] = useState(today);
  const [count, setCount] = useState('1');
  const [paying, setPaying] = useState<string>();
  const mine = leases.filter((l) => l.parcelIds.includes(parcel.id));
  const value = parseAmount(amount);
  const times = Number(count);
  const valid =
    lessor.trim() && value && due && Number.isInteger(times) && times >= 1 && times <= 20;

  /** Taksitler eşit ve yıllık; son tarih sözleşmenin bitişidir. */
  const save = () => {
    const payments = Array.from({ length: times }, (_, i) => ({
      dueDate: addMonths(due, 12 * i),
      amount: value!,
    }));
    onSave({
      id: newId(),
      parcelIds: [parcel.id],
      lessor: lessor.trim(),
      startDate: due < today ? due : today,
      endDate: payments.at(-1)!.dueDate > today ? payments.at(-1)!.dueDate : today,
      amount: value!,
      currency: 'TRY',
      unit: 'total',
      payments,
    });
    setAdding(false);
  };

  return (
    <section className="flex flex-col gap-3" aria-label={t('lease.title')}>
      <h2 className="t-title">{t('lease.title')}</h2>
      {mine.map((l) => (
        <article key={l.id} className="flex flex-col gap-2 rounded-row bg-surface p-4">
          <p className="t-body font-bold">{l.lessor}</p>
          <ul className="flex flex-col divide-y divide-line">
            {l.payments.map((p, i) => {
              const key = `${l.id}:${i}`;
              return (
                <li key={key} className="flex items-center justify-between gap-3 py-2">
                  <span className="t-body">
                    {dateLabel(p.dueDate, today)} · {money(p.amount)}
                  </span>
                  {p.paidTxId ? (
                    <span className="t-meta text-steel-text">{t('lease.paid')}</span>
                  ) : (
                    writable && (
                      <BigButton
                        variant="text"
                        onClick={() => (paying === key ? onPay(l, i) : setPaying(key))}
                      >
                        {paying === key ? t('sheet.confirm') : t('lease.pay')}
                      </BigButton>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        </article>
      ))}
      {writable && !adding && (
        <BigButton variant="secondary" fullWidth onClick={() => setAdding(true)}>
          {t('lease.add')}
        </BigButton>
      )}
      {adding && (
        <div className="flex flex-col gap-3">
          <TextField
            id="lease-lessor"
            label={t('lease.lessor')}
            value={lessor}
            onChange={setLessor}
          />
          <TextField
            id="lease-amount"
            inputMode="decimal"
            label={t('lease.amount')}
            value={amount}
            onChange={setAmount}
          />
          <TextField
            id="lease-due"
            type="date"
            label={t('lease.due')}
            value={due}
            onChange={setDue}
          />
          <TextField
            id="lease-count"
            inputMode="numeric"
            label={t('lease.count')}
            value={count}
            onChange={setCount}
          />
          <BigButton fullWidth disabled={!valid} onClick={save}>
            {t('lease.save')}
          </BigButton>
          <BigButton variant="text" onClick={() => setAdding(false)}>
            {t('settings.profile.cancel')}
          </BigButton>
        </div>
      )}
    </section>
  );
}
