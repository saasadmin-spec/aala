/* global document, window -- page.evaluate içindeki kod tarayıcıda çalışır */
// Faz 13 uçtan uca kontrolleri: karma işletmede tarla → sezon → iş → hasat → rapor.
import { Buffer } from 'node:buffer';
import { mkdirSync } from 'node:fs';

const OUT = new URL('../docs/screenshots/13/', import.meta.url).pathname;
/** Testte dış harita servisine istek gitmesin: boş karo. */
const TILE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

export async function cropChecks({ page, origin, check }) {
  mkdirSync(OUT, { recursive: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: TILE }),
  );
  const day = (n) => new Date(Date.now() - n * 86400000).toLocaleDateString('sv-SE');
  const button = (name) => page.getByRole('button', { name, exact: true });
  const shot = async (name) => {
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}${name}-${scheme}.png`, fullPage: true });
    }
    await page.emulateMedia({ colorScheme: 'light' });
  };
  const settle = () => page.waitForTimeout(1200);
  const see = (text) => page.getByText(text).first().waitFor({ timeout: 15000 });

  await page.goto(`${origin}/tarla`);
  await button('Tarla ekle').click();
  await page.getByLabel('Tarlanın adı').fill('Kuzey');
  const map = page.getByRole('application', { name: 'Tarla haritası' });
  await map.scrollIntoViewIfNeeded();
  for (const [x, y] of [
    [120, 100],
    [220, 100],
    [220, 200],
  ]) {
    await map.click({ position: { x, y } });
    await page.waitForTimeout(400);
  }
  check(
    'faz13: haritada köşelerden alan hesaplanır',
    !!(await page.getByLabel('Alan (dekar)').inputValue()),
  );
  await page.getByLabel('Alan (dekar)').fill('20');
  await page.getByRole('button', { name: 'Sınırı temizle' }).scrollIntoViewIfNeeded();
  await shot('mobil-1-tarla-formu');
  await button('Tarlayı kaydet').click();
  await page.getByRole('heading', { name: 'Kuzey' }).waitFor({ timeout: 15000 });
  await settle();

  await button('Kira sözleşmesi ekle').click();
  await page.getByLabel('Kimden kiralandı').fill('Deneme Kişi');
  await page.getByLabel('Taksit tutarı (TL)').fill('10.000');
  await button('Kirayı kaydet').click();
  await see('10.000 TL');
  await settle();
  await button('Ödendi').click();
  await button('Onayla').click();
  await see('Ödendi ✓');
  check('faz13: kira ödemesi işaretlenir', true);

  await button('Sezon aç').click();
  await page.getByLabel('Ekim tarihi').fill(day(10));
  await button('Sezonu kaydet').click();
  await see('Silajlık mısır');
  await settle();

  const record = async (type, fill) => {
    await button('Tarla işi ekle').click();
    await page.getByLabel('İşlem').selectOption({ label: type });
    for (const [label, value] of fill) await page.getByLabel(label).fill(value);
    await button('İşi kaydet').click();
    await settle();
  };
  await record('İlaçlama', [
    ['Ürün adı', 'deneme ilacı'],
    ['Hasat öncesi bekleme (gün, etiketten)', '14'],
    ['Tutar (TL, isteğe bağlı)', '2.000'],
  ]);
  await see('tarihinden önce biçmeyin');
  check('faz13: bekleme süresi uyarısı görünür', true);
  await shot('mobil-2-tarla');

  await page.goto(`${origin}/yem`);
  await button('Yem ekle').click();
  await page.getByLabel('Yemin adı').fill('Silaj');
  await button('Kaydet').click();
  await settle();
  await page.goto(`${origin}/tarla`);
  await page.getByRole('link', { name: /Kuzey/ }).click();
  await button('Tarla işi ekle').click();
  await page.getByLabel('İşlem').selectOption({ label: 'Hasat' });
  await page.getByLabel('Hasat edilen ürün').fill('silaj');
  await page.getByLabel('Miktar').fill('40');
  await page.getByLabel('Stoğa eklenecek yem').selectOption({ label: 'Silaj' });
  await button('İşi kaydet').click();
  await settle();
  await button('Sezonu kapat').click();
  await button('Onayla').click();
  await see('Kapandı');
  check('faz13: sezon kapanır', true);
  await settle();

  await page.goto(`${origin}/raporlar/field_costs`);
  // 2.000 gider + 10.000 kira = 12.000 TL; 40 ton → 0,30 TL/kg.
  await see('Kg maliyeti 0,30 TL');
  check('faz13: kg maliyeti (12.000 TL / 40.000 kg) elle hesapla aynı', true);
  await shot('mobil-3-rapor');
  await page.goto(`${origin}/yem`);
  await see('Stok: 40.000 kg');
  check('faz13: hasat yem stoğuna girer', true);

  await page.goto(`${origin}/`);
  await page
    .getByText('Kuzey')
    .first()
    .waitFor({ timeout: 15000 })
    .catch(() => {});
  await shot('mobil-4-ana');
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  check('faz13: yatay taşma yok', !overflow);
  check('faz13: sayfa hatası yok', errors.length === 0, errors.slice(0, 3).join(' | '));

  // Harita dosyası indirilemezse ekran boş kalmamalı.
  await page.route('**/ParcelMap.tsx*', (route) => route.abort());
  await page.goto(`${origin}/tarla`);
  await button('Tarla ekle').click();
  await see('Bu ekran açılamadı');
  check(
    'hata ekranı: eksik dosyada boş ekran yerine mesaj ve Yenile',
    await button('Yenile').isVisible(),
  );
  await shot('mobil-5-hata-ekrani');
  await page.unroute('**/ParcelMap.tsx*');
  await button('Yenile').click();
  await button('Tarla ekle').waitFor({ timeout: 15000 });
  check('hata ekranı: yenileyince ekran geri gelir', true);

  await button('Tarla ekle').click();
  const file = page.locator('input[type=file]');
  check(
    'faz13: dosya seçici uzantı kısıtlamaz (iOS)',
    (await file.getAttribute('accept')) === null,
  );
  await file.setInputFiles({
    name: 'Adsız KML dosyası.kml',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      '<kml><Placemark><Polygon><outerBoundaryIs><LinearRing><coordinates>' +
        '35,39,0 35.002,39,0 35.002,39.002,0 35,39,0' +
        '</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>',
    ),
  });
  await page.waitForTimeout(600);
  check(
    'faz13: KML dosyasından sınır ve alan gelir',
    !!(await page.getByLabel('Alan (dekar)').inputValue()),
  );
}
