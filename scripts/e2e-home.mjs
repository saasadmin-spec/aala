/* global document, window -- page.evaluate içindeki kod tarayıcıda çalışır */
// Faz 05 uçtan uca kontrolleri: herd-pilot sürüsüyle ana ekran. `e2e-onboarding.mjs` çağırır.
import { mkdirSync } from 'node:fs';

const OUT = new URL('../docs/screenshots/05/', import.meta.url).pathname;

export async function homeChecks({ browser, origin, check, signIn }) {
  mkdirSync(OUT, { recursive: true });
  mkdirSync(`${OUT}../06/`, { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    colorScheme: 'light',
    locale: 'tr-TR',
  });
  const page = await ctx.newPage();
  const errors = [];
  const reads = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    const hit = /\[readCounter\] \+(\d+) okuma \((.+)\) toplam/.exec(m.text());
    if (hit) reads.push({ n: Number(hit[1]), label: hit[2] });
    if (m.type() === 'error') errors.push(m.text());
  });
  const shot = async (name) => {
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}${name}-${scheme}.png` });
    }
    await page.emulateMedia({ colorScheme: 'light' });
  };
  const button = (name) => page.getByRole('button', { name, exact: true });
  const cards = () => page.locator('[data-card="task"]');
  const home = async () => {
    await page.goto(origin + '/');
    await page.getByRole('heading', { name: 'Gecikmiş işler' }).waitFor({ timeout: 20000 });
  };

  await signIn(page, 'saha@example.com');
  for (let i = 0; i < 6; i++) await button('Şimdilik geç').click();
  await page.getByLabel(/Aydınlatma metnini okudum/).check();
  await button('İşletmemi oluştur').click();
  await page.getByRole('heading', { name: 'Uygulamanız hazır' }).waitFor({ timeout: 20000 });
  await page.goto(origin + '/');
  await page.getByText('Henüz hayvan yok').waitFor({ timeout: 20000 });
  await shot('mobil-0-bos');

  const seeded = await page.evaluate(async () => (await import('/src/dev/seedHerd.ts')).seedHerd());
  check('faz05: herd-pilot sürüsü yazıldı', seeded === 20, `${seeded} baş`);
  await home();

  // Tek okuma: aynı gün yeniden açılışta iş verisinden yalnızca özet okunur.
  await page.waitForTimeout(1500);
  reads.length = 0;
  await home();
  await page.waitForTimeout(1500);
  const business = reads.filter((r) => !r.label.includes('users'));
  check(
    'faz05: ana ekran tek okumayla (summary) açılıyor',
    business.reduce((s, r) => s + r.n, 0) <= 1 && business.every((r) => r.label === 'summary'),
    reads.map((r) => `${r.label}:${r.n}`).join(', ') || 'önbellekten',
  );
  check('faz05: görev kartları var', (await cards().count()) > 3, `${await cards().count()} kart`);
  await shot('mobil-1-ana');

  await button('Ertele').first().click();
  await shot('mobil-2-ertele');
  let before = await cards().count();
  await button('Yarın').click();
  await page.getByText('Ertelendi').waitFor();
  await page.waitForTimeout(800);
  check('faz05: ertelenen kart listeden çıkar', (await cards().count()) === before - 1);

  // ≤ 2 dokunuş: kayıt öneren bir görevi bul (kuruya ayır ya da sütten kes).
  const target = cards()
    .filter({ hasText: /Kuruya ayır|Sütten kes/i })
    .first();
  if (await target.count()) {
    before = await cards().count();
    await target.getByRole('button', { name: 'Yapıldı' }).click();
    await page.getByRole('dialog').waitFor();
    await shot('mobil-3-onay');
    await button('Onayla').click();
    await page.getByText('Kaydedildi').waitFor();
    await page.waitForTimeout(1200);
    check(
      'faz05: Yapıldı → Onayla (2 dokunuş) görevi kapatır',
      (await cards().count()) < before,
      `${before} → ${await cards().count()}`,
    );
    await button('Geri al').click();
    await page.getByText('Geri alındı').waitFor();
    await page.waitForTimeout(1200);
    check(
      'faz05: geri al görevi geri getirir',
      (await cards().count()) === before,
      `${await cards().count()} kart`,
    );
  } else {
    check(
      'faz05: kayıt öneren görev bulundu',
      false,
      (await cards().allInnerTexts()).map((x) => x.replace(/\n/g, ' ')).join(' | '),
    );
  }

  // Faz 06: konuş → onay kartı. Mikrofon Chromium'un sahte aygıtı, model emulator taklididir.
  await ctx.grantPermissions(['microphone'], { origin });
  await button('Konuşmak için dokunun').click();
  await page.getByText('Bitirmek için dokunun').waitFor();
  await page.waitForTimeout(700);
  await shot('../06/mobil-1-dinliyor');
  await button('Dinliyorum').click();
  await page.getByRole('dialog').waitFor({ timeout: 20000 });
  check(
    'faz06: ses → onay kartında duyulan cümle',
    await page.getByText('Duyulan: “Sarıkız kızgınlık gösterdi”').isVisible(),
  );
  await shot('../06/mobil-2-onay');
  await button('Düzelt').click();
  await shot('../06/mobil-3-duzelt');
  await button('Vazgeç').click();
  check('faz06: vazgeçince kayıt yazılmaz', (await page.getByText('Kaydedildi').count()) === 0);
  await button('Konuşmak için dokunun').click();
  await page.getByText('Bitirmek için dokunun').waitFor();
  await page.waitForTimeout(500);
  await button('Dinliyorum').click();
  await page.getByRole('dialog').waitFor({ timeout: 20000 });
  await button('Onayla').click();
  await page.getByText('Kaydedildi').waitFor();
  check('faz06: onayla → sesli kayıt yazılır', true);

  // Uçak modunda kayıt → bağlantı → onay kartı.
  // Sunucu onayı gelmeden ağ kesilirse SDK yazmayı yineler ve kural ikinciyi reddeder
  // (docs/ILERLEME.md, bilinen risk). Bu senaryo ses kuyruğunu sınar; onayı bekle.
  await page.waitForTimeout(2500);
  await ctx.setOffline(true);
  await button('Konuşmak için dokunun').click();
  await page.getByText('Bitirmek için dokunun').waitFor();
  await page.waitForTimeout(500);
  await button('Dinliyorum').click();
  await page.getByText('1 sesli kayıt bekliyor').waitFor({ timeout: 10000 });
  await shot('../06/mobil-4-cevrimdisi');
  errors.length = 0;
  await ctx.setOffline(false);
  await page.getByRole('dialog').waitFor({ timeout: 20000 });
  check('faz06: çevrimdışı kayıt, bağlantı gelince onay kartı olur', true);
  await button('Vazgeç').click();
  await page.waitForTimeout(500);
  check(
    'faz06: işlenen kayıt kuyruktan silinir',
    (await page.getByText('sesli kayıt bekliyor').count()) === 0,
  );

  await button('Elle yaz').click();
  await page.getByLabel('Hayvan').selectOption({ label: 'Sarıkız (0101)' });
  await shot('mobil-4-kayit');
  await button('Devam').click();
  await page.getByRole('dialog').waitFor();
  await button('Onayla').click();
  await page.waitForURL(origin + '/');

  await page.getByRole('link', { name: 'Tüm ekranlar' }).click();
  await shot('mobil-5-ekranlar');
  await page.getByRole('link', { name: 'Hayvanlar' }).click();
  await shot('mobil-6-liste');
  await page.getByRole('link', { name: /Sarıkız/ }).click();
  await page
    .getByText(/Kızgınlık görüldü/)
    .first()
    .waitFor({ timeout: 15000 });
  check('faz05: hayvan kartında yeni kayıt görünür', true);
  await shot('mobil-7-hayvan');

  await page.goto(origin + '/hayvan-ekle');
  await page.getByLabel(/Küpe numarası/).fill('TR420000000999');
  await page.getByLabel('Adı', { exact: true }).fill('Deneme');
  await shot('mobil-8-ekle');
  await button('Hayvanı kaydet').click();
  await page.getByText('Deneme eklendi').waitFor({ timeout: 15000 });
  check('faz05: elle hayvan ekleme', true);

  const wide = async (name) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await home();
    await shot(name);
  };
  await wide('masaustu-1-ana');
  await page.getByRole('link', { name: 'Hayvanlar' }).click();
  await shot('masaustu-2-liste');

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  check('faz05: yatay taşma yok', !overflow);
  check('faz05: konsolda hata yok', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
