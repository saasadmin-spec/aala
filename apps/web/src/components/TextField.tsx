import type { InputHTMLAttributes } from 'react';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** Etiketli metin alanı (≥56 px). Etiket her zaman görünür; yer tutucu etiketin yerini tutmaz. */
export function TextField({ label, value, onChange, id, className = '', ...rest }: Props) {
  const fieldId = id ?? `f-${label}`;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={fieldId} className="t-meta text-steel-text">
        {label}
      </label>
      <input
        {...rest}
        id={fieldId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="t-body min-h-touch w-full rounded-button border border-line bg-surface px-4 text-ink placeholder:text-steel-text"
      />
    </div>
  );
}
