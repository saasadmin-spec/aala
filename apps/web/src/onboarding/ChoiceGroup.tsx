import { ChoiceCard } from '../components/ChoiceCard';

export interface ChoiceOption<V extends string | number> {
  value: V;
  title: string;
  description?: string;
}

interface Props<V extends string | number> {
  label: string;
  options: readonly ChoiceOption<V>[];
  value: V | undefined;
  onChange: (value: V) => void;
}

/** Tek seçimli kart grubu (erişilebilir radiogroup). */
export function ChoiceGroup<V extends string | number>({
  label,
  options,
  value,
  onChange,
}: Props<V>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-3">
      {options.map((o) => (
        <ChoiceCard
          key={o.value}
          title={o.title}
          {...(o.description !== undefined && { description: o.description })}
          selected={value === o.value}
          onSelect={() => onChange(o.value)}
        />
      ))}
    </div>
  );
}
