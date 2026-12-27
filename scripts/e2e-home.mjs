/* global document, window -- page.evaluate içindeki kod tarayıcıda çalışır */
// Faz 05 uçtan uca kontrolleri: herd-pilot sürüsüyle ana ekran. `e2e-onboarding.mjs` çağırır.
import { mkdirSync } from 'node:fs';

const OUT = new URL('../docs/screenshots/05/', import.meta.url).pathname;

export async function homeChecks({ browser, origin, check, signIn }) {
  mkdirSync(OUT, { recursive: true });
  mkdirSync(`${OUT}../06/`, { recursive: true });
  mkdirSync(`${OUT}../07/`, { recursive: true });
  mkdirSync(`${OUT}../10/`, { recursive: true });
  mkdirSync(`${OUT}../11/`, { recursive: true });
  mkdirSync(`${OUT}../12/`, { recursive: true });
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
  page.on('response', (r) => {
    if (r.status() === 403) console.log('403', r.request().method(), r.url().slice(0, 200));
  });
  const shot = async (name) => {
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}${name}-${scheme}.png` });
    }
    await page.emulateMedia({ colorScheme: 'light' });
  };
  const daysAgo = (n) => new Date(Date.now() - n * 86400000).toLocaleDateString('sv-SE');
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

  // Faz 07: fotoğraf → onay kartı. Model emulator taklididir; görsel içeriği önemsizdir.
  const photo = { name: 'kupe.png', mimeType: 'image/png', buffer: await page.screenshot() };
  const shoot = (testId = 'photo-input') => page.getByTestId(testId).setInputFiles(photo);
  const waiting = (n) => page.getByRole('button', { name: `${n} fotoğraf bekliyor` });

  // Çevrimdışı tek fotoğraf küpe sayılmaz: bağlantı gelince türü tanınarak okunur.
  await ctx.setOffline(true);
  await shoot();
  await waiting(1).waitFor({ timeout: 10000 });
  await shot('../07/mobil-9-cevrimdisi');
  errors.length = 0;
  await ctx.setOffline(false);
  await waiting(1).click();
  // Taklit model türsüz istekte küpe döner; kullanıcı türü değiştirir, fotoğraf aynı kalır.
  await page.getByText('Küpe net okunamadı. Numarayı kontrol edin.').waitFor({ timeout: 20000 });
  await button('Fatura').click();
  await page.getByRole('dialog').getByText('Gelir / gider onayı').waitFor({ timeout: 20000 });
  await button('Vazgeç').click();
  await waiting(1).waitFor({ state: 'detached', timeout: 5000 });
  check('faz07: çevrimdışı tek fotoğraf tanınarak okunur, vazgeçince silinir', true);
  await ctx.setOffline(true);
  await shoot();
  await waiting(1).waitFor({ timeout: 10000 });
  errors.length = 0;
  await ctx.setOffline(false);
  await waiting(1).click();
  await page.getByText('Küpe net okunamadı. Numarayı kontrol edin.').waitFor({ timeout: 20000 });
  await button('Sağlık').click();
  await page.getByText('Uygulama fotoğraftan teşhis koymaz.').waitFor({ timeout: 20000 });
  await page.getByLabel('Hayvan').selectOption({ label: 'Sarıkız (0101)' });
  await button('Devam et').click();
  await page.getByText('Fotoğraf bu kayda eklenecek.').waitFor();
  check('faz07: onaylanmadan kuyruktaki sağlık fotoğrafı durur', (await waiting(1).count()) === 1);
  await button('Vazgeç').click();
  await waiting(1).waitFor({ state: 'detached', timeout: 5000 });
  check('faz07: çevrimdışı sağlık fotoğrafı onay kartına kadar gelir', true);

  await shot('../07/mobil-0-ana');
  await shoot();
  await page.getByText('Küpe net okunamadı. Numarayı kontrol edin.').waitFor({ timeout: 20000 });
  await shot('../07/mobil-1-kupe');
  await button('1 hayvanı kaydet').click();
  await page.getByText('1 hayvan eklendi').waitFor({ timeout: 15000 });
  check('faz07: küpe fotoğrafı onayla hayvan olur', true);
  await shoot();
  await page.getByText('Bu küpe kayıtlı').waitFor({ timeout: 20000 });
  check('faz07: kayıtlı küpe yeniden eklenmez', true);
  await shot('../07/mobil-2-kayitli');

  await button('Fatura').click();
  await page.getByRole('dialog').getByText('Gelir / gider onayı').waitFor({ timeout: 20000 });
  await shot('../07/mobil-3-fatura');
  await page.getByText('Tutar ve tarih gerekli.').waitFor({ timeout: 15000 });
  check('faz12: tarihsiz fatura onaylanamaz', await button('Onayla').isDisabled());
  await page.getByRole('dialog').getByLabel('Tarih', { exact: true }).fill(daysAgo(40));
  await shot('../12/mobil-1-fatura');
  await button('Onayla').click();
  await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 15000 });
  check('faz12: fatura onaylanınca gider olur', true);

  await shoot();
  await button('Sağlık').click();
  await page.getByText('Uygulama fotoğraftan teşhis koymaz.').waitFor({ timeout: 20000 });
  await page.getByLabel('Hayvan').selectOption({ label: 'Sarıkız (0101)' });
  await shot('../07/mobil-4-saglik');
  await button('Devam et').click();
  await page.getByText('Fotoğraf bu kayda eklenecek.').waitFor();
  await shot('../07/mobil-5-saglik-onay');
  await button('Onayla').click();
  await page.getByText('Kaydedildi').waitFor({ timeout: 15000 });
  const uploaded = async () => {
    const url = 'http://127.0.0.1:9199/v0/b/demo-suru.appspot.com/o';
    const res = await fetch(url, { headers: { Authorization: 'Bearer owner' } });
    const { items = [] } = await res.json();
    return items.some((i) => /\/events\/[^/]+\/1\.jpg$/.test(i.name));
  };
  let found = false;
  for (let i = 0; i < 20 && !(found = await uploaded()); i++) await page.waitForTimeout(500);
  check("faz07: sağlık fotoğrafı Storage'a yüklenir", found);

  await page.goto(origin + '/toplu-kurulum');
  await button('Küpeyi çek').waitFor({ timeout: 20000 });
  await shot('../07/mobil-6-toplu');
  await shoot('bulk-input');
  await button('Adını söyle').click();
  await button('Bitir').waitFor();
  await page.waitForTimeout(400);
  await button('Bitir').click();
  await shoot('bulk-input');
  await shot('../07/mobil-7-toplu-ad');
  await button('Adsız devam et').click();
  await button('Listeyi kontrol et (2)').click({ timeout: 30000 });
  // Taklit model hep aynı küpeyi okur: ikisi de yinelenen; numaralar elle düzeltilir.
  await button('2 hayvanı kaydet').click();
  await page.getByText('Bu küpe zaten kayıtlı').first().waitFor();
  await shot('../07/mobil-8-toplu-liste');
  const tags = page.getByLabel(/Küpe numarası/);
  await tags.nth(0).fill('TR340000000901');
  await tags.nth(1).fill('TR340000000902');
  await button('2 hayvanı kaydet').click();
  await page.getByText('2 hayvan eklendi').waitFor({ timeout: 15000 });
  check('faz07: toplu kurulum iki hayvanı tek onayla ekler', true);
  await home();

  await page.goto(origin + '/sagim');
  const tank = async (liters) => {
    await page.getByLabel('Tankta kaç litre?').fill(liters);
    await button('Tank toplamını kontrol et').click();
    await page.getByRole('dialog').waitFor({ timeout: 20000 });
  };
  await tank('210');
  await shot('../08/mobil-5-tank-onay');
  await button('Onayla').click();
  await page.getByText('Kaydedildi: 210 litre').waitFor({ timeout: 15000 });
  await tank('215');
  await page.getByText('210 litrelik kayıt var').waitFor({ timeout: 15000 });
  check('faz08: ikinci tank girişi öncekinin yerine geçer', true);
  await button('Onayla').click();
  await page.getByText('Kaydedildi: 215 litre').waitFor({ timeout: 15000 });
  check(
    'faz08: ölçeri olmayan işletmede yalnızca tank girişi',
    (await button('Ölçümü söylemek için dokunun').count()) === 0,
  );
  await home();
  await button('Sağım').waitFor({ timeout: 15000 });
  await shot('../08/mobil-6-ana-ekran');
  await button('Sağım').click();
  await page.getByLabel('Tankta kaç litre?').waitFor({ timeout: 15000 });
  check('faz08: ana ekrandaki Sağım düğmesi ekranı açar', true);
  await shot('../08/mobil-7-sagim-tank');
  await home();

  // Ana ekranda sesle süt: model yanıtı verilen olaya çevrilir (ses taklidi).
  let spoken;
  await page.route('**/interpretVoice', async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const args = body.result?.toolCalls?.[0]?.args;
    // Sağım ekranının isteği (milk_session taklidi) olduğu gibi kalır.
    if (spoken && args?.events) {
      args.transcript = spoken.transcript;
      args.events = [{ date: args.events[0].date, animalRefs: [], ...spoken.event }];
    }
    await route.fulfill({ response, json: body });
  });
  spoken = {
    transcript: 'tanka yüz doksan litre',
    event: { type: 'herd_milk_total', payload: { liters: 190 } },
  };
  await button('Konuşmak için dokunun').click();
  await page.getByText('Bitirmek için dokunun').waitFor();
  await page.waitForTimeout(500);
  await button('Dinliyorum').click();
  await page.getByText('215 litrelik kayıt var').waitFor({ timeout: 20000 });
  check('tank: sesle söylenen toplam önceki kaydın yerine geçeceğini söyler', true);
  await shot('../08/mobil-8-ses-tank');
  await button('Onayla').click();
  await button('Geri al').click();
  await page.getByText('Geri alındı').waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  // Geri alınca 215 geri gelmeli: yeni giriş onu görür.
  await page.goto(origin + '/sagim');
  await tank('200');
  await page.getByText('215 litrelik kayıt var').waitFor({ timeout: 15000 });
  check('tank: geri al önceki değeri döndürür', true);
  await button('Vazgeç').click();

  const sayMilk = async (animalRef, liters) => {
    spoken = {
      transcript: `${animalRef} ${liters}`,
      event: { type: 'milk_session', payload: { measurements: [{ animalRef, liters }] } },
    };
    await home();
    await button('Konuşmak için dokunun').click();
    await page.getByText('Bitirmek için dokunun').waitFor();
    await page.waitForTimeout(500);
    await button('Dinliyorum').click();
    await page.getByRole('dialog').waitFor({ timeout: 20000 });
  };
  await sayMilk('Sarıkız', 16);
  await button('Onayla').click();
  await page.getByText('Kaydedildi').waitFor({ timeout: 15000 });
  await sayMilk('Benekli', 9);
  await page.getByText('Bu sağım için kayıt var').waitFor({ timeout: 15000 });
  check('süt: sesle ikinci ölçüm önceki kayda eklenir', true);
  check(
    'süt: sağım söylenmeyince kayıt saatinden yazılır ve kartta görünür',
    (await page
      .getByRole('dialog')
      .getByText(/Sağım: (Sabah|Akşam)/)
      .count()) === 1,
  );
  await button('Onayla').click();
  await page.getByText('Kaydedildi').waitFor({ timeout: 15000 });
  const yesterday = new Date(Date.now() - 86400000).toLocaleDateString('sv-SE', {
    timeZone: 'Europe/Istanbul',
  });
  spoken = {
    transcript: 'dün Sarıkız on iki',
    event: {
      type: 'milk_session',
      date: yesterday,
      payload: { measurements: [{ animalRef: 'Sarıkız', liters: 12 }] },
    },
  };
  await home();
  await button('Konuşmak için dokunun').click();
  await page.getByText('Bitirmek için dokunun').waitFor();
  await page.waitForTimeout(500);
  await button('Dinliyorum').click();
  await page.getByText('Hangi sağım olduğunu seçin.').waitFor({ timeout: 20000 });
  check('süt: geçmiş günde sağım seçilmeden onaylanamaz', await button('Onayla').isDisabled());
  await shot('../08/mobil-9-sagim-sec');
  await page.getByRole('dialog').getByLabel('Sağım').selectOption({ label: 'Akşam' });
  check('süt: sağım seçilince onaylanabilir', await button('Onayla').isEnabled());
  await button('Vazgeç').click();
  await page.unroute('**/interpretVoice');

  // Profilden ölçer açılır: aynı ekranda sağım listesi gelir.
  await page.goto(origin + '/ayarlar/isletme');
  await page.getByLabel('Çiftlik adı').waitFor({ timeout: 15000 });
  await page.getByLabel('Çiftlik adı').fill('Saha Çiftliği');
  await page.getByRole('radio', { name: /^Mekanik ölçer/ }).check();
  await button('Kaydet').click();
  await button('Onayla ve kaydet').click();
  await page.getByRole('heading', { name: 'Kaydedildi.' }).waitFor({ timeout: 10000 });
  // Faz 08: sağım ekranı — ses parçası → listede ölçüm; bilinmeyen ad seçtirilir.
  mkdirSync(`${OUT}../08/`, { recursive: true });
  await page.goto(origin + '/sagim');
  await button('Ölçümü söylemek için dokunun').waitFor({ timeout: 20000 });
  await button('Ölçümü söylemek için dokunun').click();
  await page.waitForTimeout(500);
  await button('Dinliyorum').click();
  await page.getByText('hangi inek?').waitFor({ timeout: 20000 });
  check('faz08: ölçüm listede birikir', (await page.getByText('✓ 14 kg → 13,18 L').count()) === 1);
  await shot('../08/mobil-1-sagim');
  await page.getByLabel('hangi inek?').selectOption({ label: 'Benekli (0147)' });
  check(
    'faz08: eşleşmeyen ölçüm seçilen ineğe yazılır',
    (await page.getByText('✓ 9,5 kg → 8,95 L').count()) === 1,
  );
  const speak = async () => {
    await button('Ölçümü söylemek için dokunun').click();
    await page.waitForTimeout(500);
    await button('Dinliyorum').click();
  };
  await page.reload();
  await page.getByText('✓ 14 kg → 13,18 L').waitFor({ timeout: 20000 });
  check('faz08: kaydedilmemiş oturum yeniden açılışta durur', true);
  await button('Listeyi kontrol et').click();
  await button('2 ineğin sütünü kaydet').waitFor({ timeout: 20000 });
  check(
    'süt: ana ekran ölçümleri aynı sağımın kaydında',
    (await page.getByText('Önceki kayıtta: 9 L').count()) === 1,
  );
  await shot('../08/mobil-2-onay');
  await button('2 ineğin sütünü kaydet').click();
  await page.getByText('Kaydedildi: 22,13 litre').waitFor({ timeout: 15000 });
  check('faz08: onayla → sağım kaydı yazılır', true);

  // Aynı sağım ikinci kez: çevrimdışı söylenir, bağlantı gelince işlenir, önceki kayıtla birleşir.
  await ctx.setOffline(true);
  await speak();
  await page.getByText('1 ifade bekliyor').waitFor({ timeout: 10000 });
  await shot('../08/mobil-3-cevrimdisi');
  errors.length = 0;
  await ctx.setOffline(false);
  await page.getByText('hangi inek?').waitFor({ timeout: 20000 });
  check('faz08: çevrimdışı ifade bağlantı gelince işlenir', true);
  await page.getByLabel('hangi inek?').selectOption({ label: 'Pamuk (0203)' });
  await button('Listeyi kontrol et').click();
  await page.getByText('Bu sağım için kayıt var').waitFor({ timeout: 20000 });
  await page.getByLabel('Pamuk (0203)').fill('11');
  await shot('../08/mobil-4-birlestirme');
  await button('3 ineğin sütünü kaydet').click();
  await page.getByText('Kaydedildi: 32,49 litre').waitFor({ timeout: 15000 });
  check('faz08: aynı sağım önceki kayıtla birleşir', true);

  await home();

  // Parametreler: aralık dışı kaydedilemez; onaylanan değer kalır ve dönüşümde kullanılır.
  await page.goto(origin + '/ayarlar/parametreler');
  const pct = page.getByLabel('Süt ölçeri fazla gösterme payı (%)');
  await pct.waitFor({ timeout: 15000 });
  await page.getByLabel('Sütten kesme yaşı (gün)').fill('10');
  check(
    'parametre: aralık dışı değer kaydedilemez',
    await button('Değişiklikleri kontrol et').isDisabled(),
  );
  await page.getByLabel('Sütten kesme yaşı (gün)').fill('75');
  await pct.fill('2,5');
  await shot('../08/mobil-10-parametreler');
  await button('Değişiklikleri kontrol et').click();
  await shot('../08/mobil-11-parametre-onay');
  await button('Onayla ve kaydet').click();
  await page.getByText('Kaydedildi.').waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  await page.reload();
  await pct.waitFor({ timeout: 15000 });
  check('parametre: kaydedilen değer yeniden açılışta durur', (await pct.inputValue()) === '2,5');
  await page.goto(origin + '/ayarlar/bildirimler');
  // Emulator'da Web Push anahtarı yok (başsız tarayıcıda izin de kapalı olabilir): düğme çıkmaz,
  // nedeni yazılır. Gönderim gerçek cihazda denenir.
  await page.getByText(/Günde tek bildirim/).waitFor({ timeout: 15000 });
  const reason = page.getByText(/Bildirimler henüz kurulmadı|bildirim izni kapalı/);
  check(
    'bildirim: kullanılamazken düğme yerine nedeni görünür',
    (await reason.count()) === 1 && (await button('Bildirimleri aç').count()) === 0,
  );
  await shot('../08/mobil-13-bildirimler');

  await page.goto(origin + '/ayarlar/fiyatlar');
  await page.getByText('Henüz fiyat girilmedi.').waitFor({ timeout: 15000 });
  await page.getByLabel('Birim fiyat (TL)').fill('21,5');
  await button('Fiyatı kontrol et').click();
  await button('Onayla ve kaydet').click();
  await page.getByLabel('Ne fiyatı').selectOption({ label: 'Yem alışı' });
  await page.getByLabel('Yemin adı').fill('TMR');
  await page.getByLabel('Birim', { exact: true }).selectOption({ label: 'ton' });
  await page.getByLabel('Birim fiyat (TL)').fill('12500');
  await button('Fiyatı kontrol et').click();
  await button('Onayla ve kaydet').click();
  await page.waitForTimeout(1500);
  await page.reload();
  await page.getByText('TMR: 12.500 TL/ton').waitFor({ timeout: 15000 });
  check(
    'fiyat: süt ve yem fiyatı geçmişte durur',
    (await page.getByText('21,5 TL/litre').count()) === 1,
  );
  await shot('../08/mobil-12-fiyatlar');
  await button('İptal et').first().click();
  await button('Evet, bu fiyatı iptal et').click();
  await page.getByText('İptal edildi').waitFor({ timeout: 10000 });
  check('fiyat: yanlış giriş iptal edilir, silinmez', true);
  // Faz 10: raporlar.
  await page.goto(origin + '/raporlar');
  await page.getByRole('link', { name: /Sürü özeti/ }).waitFor({ timeout: 15000 });
  await shot('../10/mobil-1-liste');
  await page.getByRole('link', { name: /Sürü özeti/ }).click();
  await page.getByText(/^Toplam \d+ hayvan$/).waitFor({ timeout: 15000 });
  await shot('../10/mobil-2-ozet');
  await page.goto(origin + '/raporlar/upcoming_calvings');
  await page
    .getByText(/muayene bekliyor$/)
    .first()
    .waitFor({ timeout: 15000 });
  check('rapor: beklenen doğumlar açılır', true);
  await shot('../10/mobil-3-dogumlar');
  await page.goto(origin + '/raporlar/animal_milk_curve');
  await page.getByRole('link', { name: 'Sarıkız (0101)' }).click();
  await page.getByText(/En yüksek gün|henüz kayıt yok/).waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  check('rapor: süt grafiği çizilir', (await page.locator('.recharts-line').count()) === 1);
  await shot('../10/mobil-4-sut-egrisi');
  await page.goto(origin + '/raporlar/herd_milk_trend');
  await page.getByText(/Tank toplamı|henüz kayıt yok/).waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  check('rapor: sürü süt eğilimi çizilir', (await page.locator('.recharts-bar').count()) > 0);
  await shot('../10/mobil-5-egilim');
  await page.goto(origin + '/raporlar/kpi_milk');
  await page.getByText(/Hesaplanma/).waitFor({ timeout: 20000 });
  check(
    'rapor: az veride KPI gri uyarıyla gösterilir',
    (await page.getByText(/Henüz yeterli veri yok/).count()) > 0,
  );
  await shot('../10/mobil-6-kpi-sut');
  await page.waitForTimeout(1500);
  reads.length = 0;
  await page.reload();
  await page.getByText(/Hesaplanma/).waitFor({ timeout: 20000 });
  await page.waitForTimeout(1000);
  check(
    'rapor: aynı gün KPI yeniden hesaplanmaz',
    !reads.some((r) => r.label === 'events' || r.label === 'animals'),
    reads.map((r) => `${r.label}:${r.n}`).join(', ') || 'önbellekten',
  );
  await page.goto(origin + '/raporlar/kpi_repro');
  await page.getByText(/Hesaplanma/).waitFor({ timeout: 20000 });
  await shot('../10/mobil-7-kpi-ureme');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/raporlar');
  await page.getByRole('link', { name: /Sürü özeti/ }).waitFor({ timeout: 15000 });
  await shot('../10/masaustu-1-liste');
  await page.setViewportSize({ width: 390, height: 844 });
  await home();

  // Faz 11: ekipman ve bakım.
  await page.goto(origin + '/ekipman');
  await button('Ekipman ekle').click();
  await page.getByLabel('Tür').selectOption({ label: 'Yem karma makinesi' });
  await button('Kaydet').click();
  await page.getByText(/Bakım planı yok/).waitFor({ timeout: 15000 });
  await button('Bakım ekle').click();
  await button('Yağlama').click();
  await page.getByLabel('Kaç günde bir').fill('7');
  await page.getByLabel('En son ne zaman yapıldı').fill(daysAgo(10));
  await shot('../11/mobil-1-plan-formu');
  await button('Kaydet').click();
  await page.getByText('7 günde bir').waitFor({ timeout: 15000 });
  await home();
  const service = cards().filter({ hasText: 'Yem karma makinesi' });
  await service.waitFor({ timeout: 15000 });
  check('ekipman: geciken bakım ana ekrana düşer', (await service.count()) === 1);
  await service.getByRole('button', { name: 'Yapıldı' }).click();
  await page.getByText('Yağlama').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);
  await page.goto(origin + '/ekipman');
  await page.getByRole('link', { name: /Yem karma makinesi/ }).click();
  await page.getByText('Yağlama yapıldı').waitFor({ timeout: 15000 });
  check(
    'ekipman: "Yapıldı" bakım kaydı yazar ve sonraki görevi açar',
    (await page.getByText(/^Yağlama: /).count()) === 1,
  );
  await button('Arıza bildir').click();
  await page.getByLabel('Arıza nedir').fill('Kayış koptu');
  await button('Kaydet').click();
  await page.getByText(/^Açık arıza: /).waitFor({ timeout: 15000 });
  await button('Saat gir').click();
  await page.getByLabel('Sayaçtaki saat').fill('1.250');
  await button('Kaydet').click();
  await page.getByText(/Sayaç: 1\.250 saat/).waitFor({ timeout: 15000 });
  check('ekipman: arıza görevi ve sayaç görünür', true);
  await shot('../11/mobil-2-detay');
  await button('Bakım yapıldı').click();
  await page.getByLabel('Hangi bakım').selectOption({ label: 'Onarım' });
  await shot('../11/mobil-3-kayit-formu');
  await button('Kaydet').click();
  await page.getByText(/^Açık arıza: /).waitFor({ state: 'detached', timeout: 15000 });
  check('ekipman: onarım kaydı arızayı kapatır', true);
  await page.goto(origin + '/ekipman');
  await page.getByRole('link', { name: /Yem karma makinesi/ }).waitFor({ timeout: 15000 });
  await shot('../11/mobil-4-liste');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('link', { name: /Yem karma makinesi/ }).click();
  await page.getByRole('heading', { name: 'Geçmiş' }).waitFor({ timeout: 15000 });
  await shot('../11/masaustu-1-detay');
  await page.setViewportSize({ width: 390, height: 844 });
  // Sesle bakım: model yanıtı taklit edilir; makine ve bakım eşlemesi istemcidedir.
  await home();
  await page.route('**/interpretVoice', (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
      json: {
        result: {
          toolCalls: [
            {
              tool: 'record_events',
              args: {
                transcript: 'karma makinesinin bakımını yaptık',
                events: [
                  {
                    type: 'maintenance_done',
                    equipmentRef: 'karma makinesinin',
                    animalRefs: [],
                    date: daysAgo(0),
                    payload: {},
                  },
                ],
              },
            },
          ],
        },
      },
    }),
  );
  await button('Konuşmak için dokunun').click();
  await page.getByText('Bitirmek için dokunun').waitFor();
  await page.waitForTimeout(500);
  await button('Dinliyorum').click();
  await page.getByText('Hangi bakım yapıldı?').waitFor({ timeout: 20000 });
  await shot('../11/mobil-5-hangi-bakim');
  await page.getByRole('dialog').getByRole('button', { name: 'Yağlama', exact: true }).click();
  await page.getByText('Yem karma makinesi: Bakım yapıldı').waitFor({ timeout: 10000 });
  await shot('../11/mobil-6-onay');
  await button('Onayla').click();
  await page.getByText('Kaydedildi').waitFor();
  check('ekipman: sesle bakım, onay kartından geçerek yazılır', true);
  await page.unroute('**/interpretVoice');
  await page.goto(origin + '/ekipman');
  await page.getByRole('link', { name: /Yem karma makinesi/ }).click();
  await page.getByRole('heading', { name: 'Geçmiş' }).waitFor({ timeout: 15000 });
  // Sonraki kontroller hayvan görev kartlarını sayar: ekipman kullanımdan kalkar.
  await button('Kullanımdan kaldır').click();
  await button('Yeniden kullanıma al').waitFor({ timeout: 15000 });
  await home();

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
  await button('Fotoğrafı aç').first().waitFor({ timeout: 15000 });
  check('faz07: sağlık kaydında fotoğraf bağlantısı var', true);
  await shot('mobil-7-hayvan');

  await page.goto(origin + '/hayvan-ekle');
  await page.getByLabel(/Küpe numarası/).fill('TR420000000999');
  await page.getByLabel('Adı', { exact: true }).fill('Deneme');
  await shot('mobil-8-ekle');
  await button('Hayvanı kaydet').click();
  await page.getByText('Deneme eklendi').waitFor({ timeout: 15000 });
  check('faz05: elle hayvan ekleme', true);

  // Faz 12: yem, gider, sesle gider ve litre başına yem maliyeti.
  await page.goto(origin + '/yem');
  await button('Yem ekle').click();
  await page.getByLabel('Yemin adı').fill('TMR');
  await button('Kaydet').click();
  await button('Günlük tüketim').click();
  await page.getByLabel('Hangi tarihten itibaren').fill(daysAgo(90));
  await page.getByLabel('Sağmal (kg/gün)').fill('100');
  await button('Kaydet').click();
  await page.getByText('Sağmal 100 kg').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1500);

  await page.goto(origin + '/finans');
  await button('Gelir veya gider ekle').click();
  await page.getByLabel('Kategori').selectOption({ label: 'Yem' });
  await page.getByLabel('Hangi yem').selectOption({ label: 'TMR' });
  await page.getByLabel('Tutar (TL)').fill('10.000');
  await page.getByLabel('Miktar (kg)').fill('1000');
  await button('Kaydı kontrol et').click();
  await button('Onayla').click();
  await page.getByText('Gider · Yem · 10.000,00 TL').waitFor({ timeout: 15000 });
  await page.goto(origin + '/yem');
  await page.getByText('Stok: 900 kg · yaklaşık 9 gün yeter').waitFor({ timeout: 15000 });
  check('faz12: yem faturası stoğa girer, günlük tüketim düşer', true);
  await shot('../12/mobil-2-yem');

  const say = async (transcript, toolCalls) => {
    await home();
    await page.route('**/interpretVoice', (route) =>
      route.fulfill({
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
        json: { result: { toolCalls } },
      }),
    );
    await button('Konuşmak için dokunun').click();
    await page.getByText('Bitirmek için dokunun').waitFor();
    await page.waitForTimeout(500);
    await button('Dinliyorum').click();
    await page.getByRole('dialog').getByText(transcript).waitFor({ timeout: 20000 });
  };
  await say('mazot aldık üç bin beş yüz', [
    {
      tool: 'record_transaction',
      args: {
        transcript: 'mazot aldık üç bin beş yüz',
        direction: 'expense',
        category: 'energy',
        amount: 3500,
        date: daysAgo(0),
      },
    },
  ]);
  await page.getByText('Gider · Enerji ve yakıt · 3.500,00 TL').waitFor({ timeout: 15000 });
  await shot('../12/mobil-3-sesle-gider');
  await button('Onayla').click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await page.waitForTimeout(1500);
  await page.unroute('**/interpretVoice');
  await say('tanka iki yüz litre', [
    {
      tool: 'record_events',
      args: {
        transcript: 'tanka iki yüz litre',
        events: [
          { type: 'herd_milk_total', animalRefs: [], date: daysAgo(0), payload: { liters: 200 } },
        ],
      },
    },
  ]);
  await button('Onayla').click();
  await page.getByText('Kaydedildi').waitFor();
  await page.unroute('**/interpretVoice');

  await page.goto(origin + '/finans');
  await page.getByText('Gider · Enerji ve yakıt · 3.500,00 TL').waitFor({ timeout: 15000 });
  await shot('../12/mobil-4-finans');
  const download = page.waitForEvent('download');
  await button('Bu ayı indir (CSV)').click();
  check('faz12: CSV indirilir', (await download).suggestedFilename().endsWith('.csv'));

  await page.goto(origin + '/raporlar/milk_cost');
  const perLiter = page
    .locator('div', { has: page.getByText('Litre başına yem (sağmal)', { exact: true }) })
    .last();
  await perLiter.getByText('5,00 TL').waitFor({ timeout: 20000 });
  check('faz12: 100 kg × 10 TL / 200 L = 5,00 TL/L (elle hesapla aynı)', true);
  await shot('../12/mobil-5-sut-maliyeti');
  await page.goto(origin + '/raporlar/finance_summary');
  await page.getByText('Gider dağılımı').waitFor({ timeout: 20000 });
  await shot('../12/mobil-6-gelir-gider');
  await page.goto(origin + '/raporlar/calf_compare');
  for (const [label, value] of [
    ['Bugün satılırsa (TL)', '15.000'],
    ['Besi süresi (gün)', '300'],
    ['Günlük yem gideri (TL)', '100'],
    ['Dönemde diğer giderler (TL)', '5.000'],
    ['Satışta beklenen canlı ağırlık (kg)', '400'],
    ['Canlı kg satış fiyatı (TL)', '150'],
  ])
    await page.getByLabel(label).fill(value);
  await page.getByText('Besi, bugün satışa göre 10.000 TL fazla bırakıyor.').waitFor();
  check('faz12: buzağı karşılaştırması', true);
  await shot('../12/mobil-7-buzagi');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(origin + '/finans');
  await page.getByText('Gider · Enerji ve yakıt · 3.500,00 TL').waitFor({ timeout: 15000 });
  await shot('../12/masaustu-1-finans');
  await page.setViewportSize({ width: 390, height: 844 });

  const wide = async (name) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await home();
    await shot(name);
  };
  await wide('masaustu-1-ana');
  await page.getByRole('link', { name: 'Hayvanlar' }).click();
  await shot('masaustu-2-liste');

  check(
    'faz13: modül kapalıyken Tarlalar yok',
    (await page.getByRole('link', { name: 'Tarlalar' }).count()) === 0,
  );
  await page.goto(origin + '/tarla');
  await page.waitForURL(origin + '/', { timeout: 15000 });
  check('faz13: modül kapalıyken /tarla ana ekrana döner', true);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  check('faz05: yatay taşma yok', !overflow);
  check('faz05: konsolda hata yok', errors.length === 0, errors.slice(0, 3).join(' | '));
  await ctx.close();
}
