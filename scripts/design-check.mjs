// Tasarım doğrulaması: vitrini gerçek tarayıcıda açar, font/tnum/dokunma hedefi/taşma denetimi yapar
// ve mobil (390×844) + masaüstü (1440×900) ekran görüntülerini açık ve koyu temada alır.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const PORT = 5199;
const URL_ = `http://localhost:${PORT}/dev/components`;
const OUT = new URL('../docs/screenshots/05a/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const server = spawn(
  'pnpm',
  ['--filter', '@suru/web', 'exec', 'vite', '--port', String(PORT), '--strictPort'],
  {
    stdio: 'ignore',
  },
);
const stop = () => server.kill('SIGTERM');
process.on('exit', stop);

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(URL_)).ok) return;
    } catch {
      /* henüz hazır değil */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Dev sunucusu başlamadı');
}

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

try {
  await waitForServer();
  const browser = await chromium.launch();
  const sizes = [
    { name: 'mobil', width: 390, height: 844 },
    { name: 'masaustu', width: 1440, height: 900 },
  ];
  for (const size of sizes) {
    for (const scheme of ['light', 'dark']) {
      const ctx = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        colorScheme: scheme,
        deviceScaleFactor: 1,
      });
      const page = await ctx.newPage();
      await page.goto(URL_);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      const tag = `${size.name}/${scheme}`;

      if (size.name === 'mobil' && scheme === 'light') {
        const info = await page.evaluate(async () => {
          const fam = getComputedStyle(document.body).fontFamily;
          const loaded = [...document.fonts].filter(
            (f) => f.family.includes('Archivo') && f.status === 'loaded',
          ).length;
          const w = (sel) => document.querySelector(sel)?.getBoundingClientRect().width ?? 0;
          // tnum: eşit genişlikli rakam grupları aynı genişliği vermeli
          const make = (txt) => {
            const el = document.createElement('span');
            el.className = 't-num-lg';
            el.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap';
            el.textContent = txt;
            document.body.appendChild(el);
            const width = el.getBoundingClientRect().width;
            el.remove();
            return width;
          };
          return {
            fam,
            loaded,
            w1: make('1111'),
            w0: make('0000'),
            w8: make('8888'),
            tnumEl: w('[data-testid=tnum]'),
          };
        });
        check(
          'Archivo gövde fontu',
          info.fam.startsWith('Archivo') || info.fam.includes('Archivo'),
          info.fam,
        );
        check(
          'Archivo alt kümeleri yüklendi (latin + latin-ext)',
          info.loaded >= 2,
          `${info.loaded} yüklü`,
        );
        check(
          'tabular rakamlar eşit genişlikte',
          Math.abs(info.w1 - info.w0) < 0.5 && Math.abs(info.w0 - info.w8) < 0.5,
          `1111=${info.w1.toFixed(1)} 0000=${info.w0.toFixed(1)} 8888=${info.w8.toFixed(1)}`,
        );
      }

      const layout = await page.evaluate(() => {
        const small = [...document.querySelectorAll('button')]
          .map((b) => ({ t: b.textContent?.trim() ?? '', h: b.getBoundingClientRect().height }))
          .filter((b) => b.h > 0 && b.h < 56);
        const mic = document.querySelector('[data-testid=mic] button')?.getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
          small,
          mic: mic ? Math.round(mic.width) : 0,
        };
      });
      check(`${tag}: yatay taşma yok`, !layout.overflow);
      check(
        `${tag}: tüm düğmeler ≥ 56 px`,
        layout.small.length === 0,
        layout.small.map((s) => `${s.t}:${s.h}`).join(', '),
      );
      check(`${tag}: mikrofon 168 px`, layout.mic === 168, String(layout.mic));

      await page.screenshot({
        path: `${OUT}${size.name}-${scheme === 'light' ? 'acik' : 'koyu'}.png`,
        fullPage: true,
      });
      if (scheme === 'light') {
        // Cesaretin harcandığı tek an: mikrofon dinleme durumu
        await page.locator('[data-testid=mic] button[aria-pressed]').first().click();
        await page.waitForTimeout(400);
        await page
          .locator('[data-testid=mic]')
          .screenshot({ path: `${OUT}${size.name}-mikrofon-dinliyor.png` });
      }
      await ctx.close();
    }
  }
  await browser.close();
} finally {
  stop();
}
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} başarısız denetim.` : '\ndesign-check: temiz');
process.exit(failed ? 1 : 0);
