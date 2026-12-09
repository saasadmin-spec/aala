import type { ButtonHTMLAttributes } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'text';
  /** Birincil eylem 72 px; ikincil en az 56 px (docs/09). */
  fullWidth?: boolean;
}

const VARIANTS: Record<NonNullable<Props['variant']>, string> = {
  primary: 'bg-tag text-on-tag min-h-primary',
  secondary: 'bg-surface text-ink border border-steel min-h-touch',
  text: 'bg-transparent text-ink underline min-h-touch',
};

export function BigButton({
  variant = 'primary',
  fullWidth = false,
  className = '',
  ...rest
}: Props) {
  return (
    <button
      type="button"
      {...rest}
      className={`t-title inline-flex min-w-touch items-center justify-center rounded-button px-6 transition-colors duration-fast ease-out disabled:opacity-50 ${VARIANTS[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
    />
  );
}
