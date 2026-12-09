interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

/** Saat seçici (`HH:mm`). Tarayıcının yerel saat seçicisini kullanır: eldivenle de kolay. */
export function TimeField({ label, value, onChange }: Props) {
  const id = `time-${label}`;
  return (
    <div className="flex flex-1 flex-col gap-1">
      <label htmlFor={id} className="t-meta text-steel-text">
        {label}
      </label>
      <input
        id={id}
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="t-body min-h-touch w-full rounded-button border border-line bg-surface px-4 text-ink"
      />
    </div>
  );
}
