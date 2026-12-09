import { t } from '../i18n/t';

interface Props {
  label: string;
  value: string | number | null;
  unit?: string;
  /** Örnek sayısı; eşiğin altındaysa değer gri gösterilir (docs/06). */
  n?: number;
  insufficient?: boolean;
}

export function KpiValue({ label, value, unit, n, insufficient = false }: Props) {
  return (
    <div className="flex flex-col">
      <span className="t-meta text-steel-text">{label}</span>
      <span className={`t-num-lg ${insufficient ? 'text-steel-text' : 'text-ink'}`}>
        {value ?? '–'}
        {unit && <span className="t-meta ml-1 text-steel-text">{unit}</span>}
      </span>
      {n !== undefined && <span className="t-meta text-steel-text">{t('kpi.sample', { n })}</span>}
      {insufficient && <span className="t-meta text-steel-text">{t('kpi.insufficient')}</span>}
    </div>
  );
}
