// WCAG kontrast denetimi: tokens.css değerlerinden hesaplanır.
// Metinler AA (4.5:1), küpe rakamları AAA (7:1), metin dışı öğeler 3:1.
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../apps/web/src/styles/tokens.css', import.meta.url), 'utf8');

function vars(block) {
  const out = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) out[m[1]] = m[2];
  return out;
}
const light = vars(css.slice(css.indexOf(':root {'), css.indexOf(":root[data-theme='dark']")));
const darkOverrides = vars(
  css.slice(css.indexOf(":root[data-theme='dark']"), css.indexOf('@media (prefers-color-scheme')),
);
const dark = { ...light, ...darkOverrides };

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// [ön plan, arka plan, en düşük oran, açıklama]
const PAIRS = [
  ['ink', 'ground', 4.5, 'ana metin / zemin'],
  ['ink', 'surface', 4.5, 'ana metin / yüzey'],
  ['steel-text', 'surface', 4.5, 'ikincil metin / yüzey'],
  ['steel-text', 'ground', 4.5, 'ikincil metin / zemin'],
  ['on-tag', 'tag', 7, 'küpe rakamları (AAA) / sarı'],
  ['alarm', 'surface', 4.5, 'kızıl metin / yüzey'],
  ['alarm', 'ground', 4.5, 'kızıl metin / zemin'],
  ['surface', 'alarm', 4.5, 'gecikmiş tarih bloğu'],
  ['pasture', 'surface', 4.5, 'olumlu metin / yüzey'],
  ['alarm-on-tag', 'tag', 3, 'arınma noktası / sarı (metin dışı)'],
  ['stage-suckling', 'surface', 3, 'aşama şeridi (metin dışı)'],
  ['stage-weaned', 'surface', 3, 'aşama şeridi (metin dışı)'],
  ['stage-heifer', 'surface', 3, 'aşama şeridi (metin dışı)'],
  ['stage-preg-heifer', 'surface', 3, 'aşama şeridi (metin dışı)'],
  ['stage-bull', 'surface', 3, 'aşama şeridi (metin dışı)'],
  ['stage-lactating', 'surface', 3, 'aşama şeridi (metin dışı)'],
  ['stage-dry', 'surface', 3, 'aşama şeridi (metin dışı)'],
];

// Aşama şeritleri bilgi taşır ama yanında her zaman ad/kısaltma bulunur (docs/09); 3:1 altı yalnızca uyarı.
const ADVISORY = (desc) => desc.startsWith('aşama şeridi');
let failed = 0;
for (const [name, theme] of [
  ['açık', light],
  ['koyu', dark],
]) {
  for (const [fg, bg, min, desc] of PAIRS) {
    const r = ratio(theme[fg], theme[bg]);
    const ok = r >= min;
    const advisory = !ok && ADVISORY(desc);
    if (!ok && !advisory) failed++;
    console.log(
      `${ok ? 'OK  ' : advisory ? 'WARN' : 'FAIL'} [${name}] ${desc}: ${r.toFixed(2)} (en az ${min})  ${theme[fg]} / ${theme[bg]}`,
    );
  }
}
if (failed) {
  console.error(`\n${failed} kontrast sorunu.`);
  process.exit(1);
}
console.log('\ncheck-contrast: temiz');
