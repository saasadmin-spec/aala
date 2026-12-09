interface Props {
  title: string;
  /** Seçeneğin altında tek satırlık açıklama (docs/10). */
  description?: string;
  selected: boolean;
  onSelect: () => void;
}

/**
 * Tek seçimli büyük seçenek kartı (≥72 px). Seçili hal küpe sarısı yüzeydir; metin her zaman koyu.
 * Seçim otomatik ilerletmez (yanlış dokunmaya karşı): ilerleme "Devam" düğmesiyle olur.
 */
export function ChoiceCard({ title, description, selected, onSelect }: Props) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`flex min-h-primary w-full flex-col items-start justify-center rounded-row border px-4 py-3 text-left transition-colors duration-fast ease-out ${
        selected ? 'border-ink bg-tag text-on-tag' : 'border-line bg-surface text-ink'
      }`}
    >
      <span className="t-title">{title}</span>
      {description && (
        <span className={`t-meta ${selected ? 'text-on-tag' : 'text-steel-text'}`}>
          {description}
        </span>
      )}
    </button>
  );
}
