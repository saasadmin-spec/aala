interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}

/** Etiketli seçim alanı (≥56 px). */
export function SelectField({ id, label, value, onChange, options }: Props) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="t-meta text-steel-text">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="t-body min-h-touch w-full rounded-button border border-line bg-surface px-4 text-ink"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
