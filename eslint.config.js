import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/dist-functions/**',
      '**/coverage/**',
      '**/node_modules/**',
      '**/.firebase/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ['**/*.mjs', '**/*.js'], languageOptions: { globals: globals.node } },
  {
    // page.evaluate içindeki kod tarayıcıda çalışır
    files: ['scripts/design-check.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    // CLAUDE.md: tek canlı dinleyici; yalnızca useSummary.
    files: ['apps/web/src/**/*.{ts,tsx}'],
    ignores: ['apps/web/src/data/useSummary.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'firebase/firestore',
              importNames: ['onSnapshot'],
              message: 'Canlı dinleyici yalnızca data/useSummary.ts içinde kurulur (CLAUDE.md).',
            },
          ],
        },
      ],
    },
  },
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
);
