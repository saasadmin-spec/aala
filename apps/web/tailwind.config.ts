import type { Config } from 'tailwindcss';

// Tailwind'in varsayılan renk paleti KAPALI (docs/09). Renkler Faz 05a'da
// yalnızca CSS değişkeni token'ları olarak bağlanacak.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
    },
    extend: {},
  },
} satisfies Config;
