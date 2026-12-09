// Dağıtım paketi: `@suru/domain` ve zod'u tek dosyaya gömer (Cloud Build workspace bağımlılığını çözemez),
// yalnızca firebase-admin/firebase-functions harici kalır. Çıktı: dist-functions/ (firebase.json `source`).
import { build } from 'esbuild';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';

const out = new URL('../dist-functions/', import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  outfile: new URL('index.js', out).pathname,
  external: ['firebase-admin', 'firebase-admin/*', 'firebase-functions', 'firebase-functions/*'],
  sourcemap: false,
  logLevel: 'info',
});

writeFileSync(
  new URL('package.json', out),
  JSON.stringify(
    {
      name: 'suru-functions',
      private: true,
      type: 'module',
      main: 'index.js',
      engines: { node: '22' },
      dependencies: { 'firebase-admin': '^13.10.0', 'firebase-functions': '^6.6.0' },
    },
    null,
    2,
  ),
);
