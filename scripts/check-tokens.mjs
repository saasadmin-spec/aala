// Token dışı renk kullanımını yakalar (docs/09 "Yapma listesi"):
//  - ham hex renk (yalnızca apps/web/src/styles/tokens.css içinde serbest; PWA manifest/ikon dosyaları hariç)
//  - Tailwind varsayılan renk sınıfları (blue-500, gray-100 …)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('../apps/web/src/', import.meta.url).pathname;
const ALLOWED = new Set(['styles/tokens.css']);
const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
const COLORS =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const TW = new RegExp(
  `\\b(?:bg|text|border|ring|fill|stroke|from|via|to|divide|outline|decoration|shadow|accent|caret)-(?:${COLORS})-\\d{2,3}\\b`,
  'g',
);
const BARE = /\b(?:bg|text|border)-(?:white|black)\b/g;

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === 'assets') continue;
      yield* walk(p);
    } else if (/\.(tsx?|css)$/.test(name)) yield p;
  }
}

let problems = 0;
for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file);
  if (ALLOWED.has(rel)) continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const re of [HEX, TW, BARE]) {
      for (const m of line.matchAll(re)) {
        problems++;
        console.error(`${rel}:${i + 1}  token dışı renk: ${m[0]}`);
      }
    }
  });
}
if (problems) {
  console.error(`\n${problems} sorun. Renkler yalnızca tokens.css değişkenlerinden gelmeli.`);
  process.exit(1);
}
console.log('check-tokens: temiz');
