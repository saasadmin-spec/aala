import type { Config } from 'tailwindcss';

// Tailwind'in varsayılan renk paleti KAPALI. Renkler yalnızca src/styles/tokens.css'teki
// CSS değişkenleridir (docs/09-tasarim-dili.md).
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      tag: 'var(--tag)',
      'on-tag': 'var(--on-tag)',
      ink: 'var(--ink)',
      ground: 'var(--ground)',
      surface: 'var(--surface)',
      steel: 'var(--steel)',
      line: 'var(--line)',
      'steel-text': 'var(--steel-text)',
      'alarm-on-tag': 'var(--alarm-on-tag)',
      pasture: 'var(--pasture)',
      alarm: 'var(--alarm)',
      stage: {
        suckling: 'var(--stage-suckling)',
        weaned: 'var(--stage-weaned)',
        heifer: 'var(--stage-heifer)',
        'preg-heifer': 'var(--stage-preg-heifer)',
        bull: 'var(--stage-bull)',
        lactating: 'var(--stage-lactating)',
        dry: 'var(--stage-dry)',
      },
    },
    borderRadius: {
      none: '0',
      row: 'var(--r-row)',
      button: 'var(--r-button)',
      sheet: 'var(--r-sheet)',
      'tag-top': 'var(--r-tag-top)',
      'tag-bottom': 'var(--r-tag-bottom)',
      full: '9999px',
    },
    boxShadow: {
      none: 'none',
      sheet: 'var(--shadow-sheet)',
      mic: 'var(--shadow-mic)',
    },
    extend: {
      minHeight: { touch: 'var(--touch-min)', primary: 'var(--touch-primary)' },
      minWidth: { touch: 'var(--touch-min)' },
      spacing: { gutter: 'var(--gutter)', mic: 'var(--mic-size)' },
      transitionDuration: { fast: 'var(--motion-fast)', base: 'var(--motion-base)' },
    },
  },
} satisfies Config;
