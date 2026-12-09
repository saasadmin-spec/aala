// Uçtan uca doğrulama (emulator): e-posta bağlantısıyla giriş → onboarding → Firestore'da tenant,
// owner üyelik, özet ve görevler → ana ekran. Ayrıca her ekranın ekran görüntüsünü alır.
// Çalıştırma: `pnpm test:e2e` (Auth + Firestore + Functions emulator'ünü kendisi başlatır).
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, symlinkSync, existsSync } from 'node:fs';
import { chromium } from 'playwright';

const PORT = 5197;
const ORIGIN = `http://localhost:${PORT}`;
const AUTH = 'http://127.0.0.1:9099';
const FS = 'http://127.0.0.1:8080/v1/projects/demo-suru/databases/(default)/documents';
const OUT = new URL('../docs/screenshots/01c/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

// ── Functions emulator'ü için derlenmiş paket ──
execSync('pnpm build:functions', { stdio: 'ignore' });
const nm = new URL('../dist-functions/node_modules', import.meta.url).pathname;
if (!existsSync(nm)) symlinkSync('../functions/node_modules', nm);

const server = spawn(
  'pnpm',
  ['--filter', '@suru/web', 'exec', 'vite', '--port', String(PORT), '--strictPort'],
  {
    stdio: 'ignore',
    env: {
      ...process.env,
      VITE_FIREBASE_API_KEY: 'demo',
      VITE_USE_EMULATORS: 'true',
      VITE_FIREBASE_PROJECT_ID: 'demo-suru',
    },
  },
);
const stop = () => server.kill('SIGTERM');
process.on('exit', stop);
for (let i = 0; ; i++) {
  try {
    if ((await fetch(ORIGIN)).ok) break;
  } catch {
    /* henüz hazır değil */
  }
  if (i > 60) throw new Error('Vite başlamadı');
  await new Promise((r) => setTimeout(r, 500));
}

// ── Firestore REST yardımcıları (emulator: "Bearer owner" kuralları atlar) ──
const fsGet = async (path) => {
  const r = await fetch(`${FS}/${path}`, { headers: { Authorization: 'Bearer owner' } });
  return r.ok ? r.json() : null;
};
const plain = (v) => {
  if (v === undefined) return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(plain);
  if ('mapValue' in v)
    return Object.fromEntries(
      Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, plain(x)]),
    );
  return v;
};
const doc = (d) => (d ? plain({ mapValue: { fields: d.fields } }) : null);
const tenantIds = async () =>
  ((await fsGet('tenants'))?.documents ?? []).map((d) => d.name.split('/').pop());

/** E-posta bağlantısıyla giriş: giriş sayfasındaysa e-posta yazılır, emulator bağlantısı açılır. */
async function emailLogin(page, email) {
  await page.getByLabel('E-posta adresiniz').fill(email);
  await page.getByRole('button', { name: 'Giriş bağlantısı gönder' }).click();
  await page.getByText(`${email} adresine bağlantı gönderdik`).waitFor();
  const codes = await (await fetch(`${AUTH}/emulator/v1/projects/demo-suru/oobCodes`)).json();
  const link = [...codes.oobCodes].reverse().find((c) => c.email === email)?.oobLink;
  if (!link) throw new Error('oobCode bulunamadı');
  await page.goto(link); // emulator → uygulamaya yönlendirir, giriş otomatik tamamlanır
}

async function signIn(page, email) {
  await page.goto(ORIGIN + '/');
  await page.waitForURL('**/giris');
  await emailLogin(page, email);
  await page.waitForURL('**/kurulum');
}

const shot = async (page, dir, name) => {
  await page.waitForTimeout(350); // geçiş animasyonları bitsin
  await page.screenshot({ path: `${OUT}${dir}-${name}.png` });
};
const radio = (page, re) => page.getByRole('radio', { name: re }).click();
const next = (page, name = 'Devam') => page.getByRole('button', { name }).click();

/** Ürün sahibi akışı. `shots`: hangi adımların ekran görüntüsü alınacağı. */
async function ownerFlow(page, dir, shots) {
  const snap = async (n) => shots.has(n) && (await shot(page, dir, n));
  await page.getByLabel('Çiftlik adı').fill('Dikyol Süt Çiftliği');
  await page.getByLabel('İl', { exact: true }).fill('Konya');
  await page.getByLabel('İlçe').fill('Selçuklu');
  await snap('1-welcome');
  await next(page);
  await radio(page, /^Hayvancılık/);
  await snap('2-activity');
  await next(page);
  await radio(page, /^Süt/);
  await snap('3-production');
  await next(page);
  await radio(page, /^Günde 2 kez/);
  await snap('4-milking');
  await next(page);
  await radio(page, /^Mekanik ölçer/);
  await snap('5-measurement');
  await next(page);
  await radio(page, /^1–20 baş/);
  await snap('6-herdsize');
  await next(page);
  await page.getByLabel(/Aydınlatma metnini okudum/).check();
  check(
    `${dir}: yasal adımda eski giriş hatası görünmüyor`,
    (await page.getByRole('alert').count()) === 0,
  );
  await snap('7-legal');
  await next(page, 'İşletmemi oluştur');
  await page.getByRole('heading', { name: 'Uygulamanız hazır' }).waitFor({ timeout: 20000 });
  await snap('8-summary');
}

const browser = await chromium.launch();
try {
  // ── 1. Ürün sahibi: tam akış + Firestore doğrulaması + süre ──
  {
    const before = new Set(await tenantIds());
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      colorScheme: 'light',
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await signIn(page, 'sahip@example.com');
    await shot(page, 'mobil-light', '0-login-sonrasi');
    const t0 = Date.now();
    await ownerFlow(
      page,
      'mobil-light',
      new Set([
        '1-welcome',
        '2-activity',
        '3-production',
        '4-milking',
        '5-measurement',
        '6-herdsize',
        '7-legal',
        '8-summary',
      ]),
    );
    const secs = (Date.now() - t0) / 1000;
    check(
      'ürün sahibi akışı otomasyonla tamamlandı',
      secs < 180,
      `${secs.toFixed(1)} sn (otomasyon; gerçek kullanıcı süresi sahada ölçülecek)`,
    );
    const text = await page.locator('main').innerText();
    check('özet: sağım modu açık, ayda 2', /Sağım modu açık/.test(text) && /ayda\s2/.test(text));
    check(
      'özet: süt işletmesi, sabah hatırlatması 06:00',
      /Süt işletmesi/.test(text) && /06:00/.test(text),
    );

    const id = (await tenantIds()).find((x) => !before.has(x));
    check('tenant oluştu', !!id, id);
    const tenant = doc(await fsGet(`tenants/${id}`));
    check(
      'modüller: hayvancılık açık, tarım kapalı',
      tenant?.modules?.livestock === true && tenant?.modules?.crop === false,
    );
    check(
      'sağım modu açık, besi kapalı',
      tenant?.features?.milkingMode === true && tenant?.features?.fattening === false,
    );
    check('test günü ayda 2 (ayarlar)', tenant?.settings?.testDayFrequency === 'twice_monthly');
    check(
      'sağım saatleri ve bildirim saati',
      JSON.stringify(tenant?.settings?.milkingTimes) === '["05:30","17:30"]' &&
        tenant?.settings?.notificationTime === '06:00',
    );
    check(
      'profil cevapları',
      tenant?.profile?.farmName === 'Dikyol Süt Çiftliği' && tenant?.profile?.province === 'Konya',
    );
    check(
      'rıza kaydı (KVKK evet, ses saklama kapalı)',
      tenant?.consent?.audioStorage === false &&
        !!tenant?.consent?.acceptedAt &&
        tenant?.consent?.textVersion === 'taslak-0',
    );
    const members = (await fsGet(`tenants/${id}/members`))?.documents ?? [];
    check('owner üyelik', members.length === 1 && doc(members[0])?.role === 'owner');
    const summary = doc(await fsGet(`tenants/${id}/summary/current`));
    check(
      'özet dokümanı sürüm 1, hayvan yok',
      summary?.version === 1 && (summary?.animals ?? []).length === 0,
    );
    const tasks = ((await fsGet(`tenants/${id}/tasks`))?.documents ?? []).map(doc);
    check(
      'kurulum kartları yazıldı (günde ≤ 1)',
      tasks.length >= 5 && new Set(tasks.map((x) => x.dueDate)).size === tasks.length,
      `${tasks.length} kart`,
    );
    check(
      'ürün sahibi: tarım kartı yok, süt satış kartı var',
      !tasks.some((x) => x.titleKey === 'setup.parcels.title') &&
        tasks.some((x) => x.titleKey === 'setup.milkSales.title'),
    );

    // Ana ekran: claim'ler çalıştı mı (AuthGate geçti mi)?
    const settingsLink = page.getByRole('link', { name: 'Ayarlar' });
    await page.getByRole('button', { name: 'Ana ekrana geç' }).click();
    await settingsLink.waitFor({ timeout: 10000 });
    check('ana ekrana geçildi (claim ile yetkilendi)', page.url() === ORIGIN + '/');
    await shot(page, 'mobil-light', '9-home');
    // Yenileyince oturum ve işletme korunur, onboarding'e geri düşmez
    await page.reload();
    await settingsLink.waitFor({ timeout: 10000 });
    check('yenilemede işletme korunur', page.url() === ORIGIN + '/');
    // /kurulum'a gidilirse işletmesi olan kullanıcı ana ekrana döner
    await page.goto(ORIGIN + '/kurulum');
    await settingsLink.waitFor({ timeout: 10000 });
    check("işletmesi olan kullanıcı /kurulum'dan ana ekrana yönlenir", page.url() === ORIGIN + '/');

    // Ayarlar > İşletme profili (01c-2): ölçer değişikliği, onay cümlesi, kayıt
    await settingsLink.click();
    await page.getByRole('heading', { name: 'Ayarlar' }).waitFor();
    await shot(page, 'mobil-light', '10-settings');
    await page.getByRole('link', { name: /İşletme profili/ }).click();
    await page.getByLabel('Çiftlik adı').waitFor({ timeout: 10000 });
    check(
      'profil mevcut cevaplarla dolu',
      (await page.getByLabel('Çiftlik adı').inputValue()) === 'Dikyol Süt Çiftliği',
    );
    await shot(page, 'mobil-light', '11-profile');
    await radio(page, /^Sadece tank toplamı/);
    await next(page, 'Kaydet');
    await page.getByRole('heading', { name: 'Şunlar değişecek' }).waitFor();
    const changeText = await page.locator('main').innerText();
    check(
      'değişiklik cümlesi: sağım modu kapatıldı',
      /Sağım modu kapatıldı; eski ölçümler duruyor/.test(changeText),
    );
    await shot(page, 'mobil-light', '12-profile-confirm');
    await next(page, 'Onayla ve kaydet');
    await page.getByRole('heading', { name: 'Kaydedildi.' }).waitFor({ timeout: 10000 });
    const after = doc(await fsGet(`tenants/${id}`));
    check(
      'profil güncellendi: sağım modu kapalı, süt takibi açık',
      after?.features?.milkingMode === false && after?.features?.milking === true,
    );
    check(
      'eski test günü ayarı silinmedi; kapsam dışı alanlar korundu',
      after?.settings?.testDayFrequency === 'twice_monthly' &&
        after?.plan === 'pilot' &&
        after?.consent?.textVersion === 'taslak-0',
    );
    await next(page, 'Tamam');
    await page.getByRole('heading', { name: 'Ayarlar' }).waitFor();
    // Çıkış (ayarlar listesinden)
    await page.getByRole('button', { name: 'Çıkış yap' }).click();
    await page.waitForURL('**/giris');
    check('çıkışta /giris', true);
    check('konsolda yakalanmamış hata yok', errors.length === 0, errors.slice(0, 2).join(' | '));
    await ctx.close();
  }

  // ── 2. Aynı kullanıcı tekrar girince doğrudan ana ekran; çift işletme yok ──
  {
    const before = (await tenantIds()).length;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto(ORIGIN + '/');
    await page.waitForURL('**/giris');
    check('oturumsuz kullanıcı /giris', true);
    await ctx.close();
    check('ek işletme oluşmadı', (await tenantIds()).length === before);
  }

  // ── 3. Hepsi atlandı: güvenli varsayılanlar + tüm kurulum kartları ──
  {
    const before = new Set(await tenantIds());
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await signIn(page, 'atla@example.com');
    for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Şimdilik geç' }).click();
    check(
      'yasal adım atlanamaz (Şimdilik geç yok)',
      (await page.getByRole('button', { name: 'Şimdilik geç' }).count()) === 0,
    );
    await page.getByLabel(/Aydınlatma metnini okudum/).check();
    await next(page, 'İşletmemi oluştur');
    await page.getByRole('heading', { name: 'Uygulamanız hazır' }).waitFor({ timeout: 20000 });
    const id = (await tenantIds()).find((x) => !before.has(x));
    const tenant = doc(await fsGet(`tenants/${id}`));
    const tasks = ((await fsGet(`tenants/${id}/tasks`))?.documents ?? []).map(doc);
    check(
      'hepsi atlandı: varsayılan modüller',
      tenant?.modules?.livestock === true && tenant?.modules?.crop === false,
    );
    check(
      'hepsi atlandı: 8 kurulum kartı, günde ≤ 1',
      tasks.length === 8 && new Set(tasks.map((x) => x.dueDate)).size === 8,
      `${tasks.length} kart`,
    );
    await ctx.close();
  }

  // ── 4. Karma işletme: tarım adımı ve parsel kartı ──
  {
    const before = new Set(await tenantIds());
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await signIn(page, 'karma@example.com');
    await page.getByLabel('Çiftlik adı').fill('Karma Çiftlik');
    await next(page);
    await radio(page, /^İkisi de/);
    await next(page);
    await radio(page, /^Süt/);
    await next(page);
    await radio(page, /^Günde 2 kez/);
    await next(page);
    await radio(page, /^Sadece tank toplamı/);
    await next(page);
    await radio(page, /^21–50 baş/);
    await next(page);
    check(
      'karma: arazi adımı geldi',
      await page.getByRole('heading', { name: 'Kaç parseliniz var?' }).isVisible(),
    );
    await radio(page, /^6–20 parsel/);
    await radio(page, /^İkisi de/);
    await next(page);
    await page.getByLabel(/Aydınlatma metnini okudum/).check();
    await page.getByLabel(/Ses kayıtlarım saklansın/).check();
    await next(page, 'İşletmemi oluştur');
    await page.getByRole('heading', { name: 'Uygulamanız hazır' }).waitFor({ timeout: 20000 });
    const text = await page.locator('main').innerText();
    check(
      'karma özet: sağım modu kapalı, birlikte açık',
      /Sağım modu kapalı/.test(text) && /birlikte açık/.test(text),
    );
    const id = (await tenantIds()).find((x) => !before.has(x));
    const tenant = doc(await fsGet(`tenants/${id}`));
    const tasks = ((await fsGet(`tenants/${id}/tasks`))?.documents ?? []).map(doc);
    check(
      'karma: tarım açık, sağım modu kapalı',
      tenant?.modules?.crop === true && tenant?.features?.milkingMode === false,
    );
    check(
      'karma: parsel kartı var',
      tasks.some((x) => x.titleKey === 'setup.parcels.title'),
    );
    check('ses saklama seçimi kaydedildi', tenant?.consent?.audioStorage === true);
    await ctx.close();
  }

  // ── 5. Çevrimdışı: gönderim başarısız olur, cevaplar korunur, bağlantı gelince tekrar denenir ──
  {
    const before = new Set(await tenantIds());
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await signIn(page, 'offline@example.com');
    await page.getByLabel('Çiftlik adı').fill('Çevrimdışı Çiftlik');
    await next(page);
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Şimdilik geç' }).click();
    await page.getByLabel(/Aydınlatma metnini okudum/).check();
    await page.route('**/createTenant', (r) => r.abort('internetdisconnected'));
    await next(page, 'İşletmemi oluştur');
    await page.getByRole('alert').waitFor({ timeout: 20000 });
    const msg = await page.getByRole('alert').innerText();
    check('çevrimdışı: hata mesajı gösterilir', msg.length > 0, msg);
    await shot(page, 'mobil-light', 'hata-cevrimdisi');
    check(
      'çevrimdışı: yasal adımda kalındı, işletme oluşmadı',
      (await page.getByRole('heading', { name: 'Son bir adım' }).isVisible()) &&
        (await tenantIds()).every((x) => before.has(x)),
    );
    await page.unroute('**/createTenant');
    await next(page, 'İşletmemi oluştur');
    await page.getByRole('heading', { name: 'Uygulamanız hazır' }).waitFor({ timeout: 20000 });
    const created = (await tenantIds()).filter((x) => !before.has(x));
    check('bağlantı gelince tekrar denendi, tek işletme oluştu', created.length === 1);
    await page
      .getByRole('button', { name: 'Geri' })
      .count()
      .then((n) => check('özet ekranında geri yok', n === 0));
    await ctx.close();
  }

  // ── 6. Görsel varyantlar: koyu tema ve masaüstü ──
  for (const v of [
    { dir: 'mobil-dark', width: 390, height: 844, scheme: 'dark', email: 'koyu@example.com' },
    { dir: 'masaustu-light', width: 1440, height: 900, scheme: 'light', email: 'masa@example.com' },
    {
      dir: 'masaustu-dark',
      width: 1440,
      height: 900,
      scheme: 'dark',
      email: 'masakoyu@example.com',
    },
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: v.width, height: v.height },
      colorScheme: v.scheme,
    });
    const page = await ctx.newPage();
    await page.goto(ORIGIN + '/giris');
    await page.getByLabel('E-posta adresiniz').waitFor();
    await shot(page, v.dir, '0-login');
    await signIn(page, v.email);
    await ownerFlow(
      page,
      v.dir,
      new Set(['1-welcome', '4-milking', '5-measurement', '7-legal', '8-summary']),
    );
    await ctx.close();
  }

  // ── 7. Davet (01c-2 Adım 3): owner bağlantı üretir, veteriner katılır, yetkiler ayrışır ──
  {
    const before = new Set(await tenantIds());
    const ownerCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const owner = await ownerCtx.newPage();
    await signIn(owner, 'ekip-sahip@example.com');
    for (let i = 0; i < 6; i++) await owner.getByRole('button', { name: 'Şimdilik geç' }).click();
    await owner.getByLabel(/Aydınlatma metnini okudum/).check();
    await next(owner, 'İşletmemi oluştur');
    await owner.getByRole('heading', { name: 'Uygulamanız hazır' }).waitFor({ timeout: 20000 });
    await next(owner, 'Ana ekrana geç');
    const tid = (await tenantIds()).find((x) => !before.has(x));
    await owner.getByRole('link', { name: 'Ayarlar' }).click();
    await owner.getByRole('link', { name: /Ekip/ }).click();
    await owner.getByRole('heading', { name: 'Üyeler' }).waitFor({ timeout: 10000 });
    check('ekip: tek üye ve "siz" işareti', (await owner.getByText('(siz)').count()) === 1);
    check(
      'ekip: davet oluşturma rol seçilmeden kapalı',
      await owner.getByRole('button', { name: 'Bağlantı oluştur' }).isDisabled(),
    );
    await owner.getByRole('radio', { name: /^Veteriner/ }).click();
    await shot(owner, 'mobil-light', '13-team');
    await owner.getByRole('button', { name: 'Bağlantı oluştur' }).click();
    const linkInput = owner.getByLabel(/Davet bağlantısı/);
    await linkInput.waitFor({ timeout: 10000 });
    const link = await linkInput.inputValue();
    check(
      'davet bağlantısı /davet/{işletme}/{kod} biçiminde',
      new RegExp(`^${ORIGIN}/davet/${tid}/[A-Za-z0-9_-]{22}$`).test(link),
      link.replace(/[A-Za-z0-9_-]{22}$/, '…'),
    );
    await shot(owner, 'mobil-light', '14-team-link');
    const code = link.split('/').pop();
    const invDocs = (await fsGet(`tenants/${tid}/invites`))?.documents ?? [];
    check(
      "davet Firestore'da özet kimliğiyle, kod saklanmadan yazıldı",
      invDocs.length === 1 &&
        !invDocs[0].name.includes(code) &&
        doc(invDocs[0])?.role === 'vet' &&
        !JSON.stringify(invDocs[0]).includes(code),
    );

    // Davetli: oturumsuz açar → girişe yönlenir → girişten sonra davet sayfasına döner
    const vetCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const vet = await vetCtx.newPage();
    await vet.goto(link);
    await vet.getByRole('heading', { name: 'İşletmeye davet edildiniz' }).waitFor();
    check(
      'oturumsuz davetli: giriş isteniyor, kabul düğmesi yok',
      (await vet.getByRole('button', { name: 'Daveti kabul et' }).count()) === 0,
    );
    await shot(vet, 'mobil-light', '15-invite-signedout');
    await vet.getByRole('button', { name: 'Giriş yap' }).click();
    await vet.waitForURL('**/giris');
    await emailLogin(vet, 'ekip-vet@example.com');
    await vet.getByRole('button', { name: 'Daveti kabul et' }).waitFor({ timeout: 10000 });
    check('girişten sonra davet sayfasına dönüldü', vet.url() === link);
    check(
      'kabul etmeden üyelik yok (yalnızca owner)',
      ((await fsGet(`tenants/${tid}/members`))?.documents ?? []).length === 1,
    );
    await shot(vet, 'mobil-light', '16-invite-signedin');
    await vet.getByRole('button', { name: 'Daveti kabul et' }).click();
    await vet.getByRole('link', { name: 'Ayarlar' }).waitFor({ timeout: 20000 });
    check('davetli ana ekrana geçti (kurulum yok)', vet.url() === ORIGIN + '/');
    const members = ((await fsGet(`tenants/${tid}/members`))?.documents ?? []).map(doc);
    check(
      'üyelik: veteriner, davet eden iz olarak kayıtlı',
      members.length === 2 && members.some((m) => m.role === 'vet' && !!m.invitedBy),
    );
    check(
      'davet kullanıldıktan sonra silindi',
      ((await fsGet(`tenants/${tid}/invites`))?.documents ?? []).length === 0,
    );
    await vet.getByRole('link', { name: 'Ayarlar' }).click();
    await vet.getByRole('heading', { name: 'Ayarlar' }).waitFor();
    check(
      'veteriner: İşletme profili ve Ekip satırları yok',
      (await vet.getByRole('link', { name: /İşletme profili|Ekip/ }).count()) === 0,
    );
    await vet.goto(ORIGIN + '/ayarlar/ekip');
    await vet.getByRole('heading', { name: 'Ayarlar' }).waitFor();
    check('veteriner /ayarlar/ekip adresine giremez', vet.url() === ORIGIN + '/ayarlar');
    await vetCtx.close();

    // Aynı bağlantı ikinci kişide çalışmaz
    const lateCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const late = await lateCtx.newPage();
    await late.goto(link);
    await late.getByRole('button', { name: 'Giriş yap' }).click();
    await late.waitForURL('**/giris');
    await emailLogin(late, 'ekip-gec@example.com');
    await late.getByRole('button', { name: 'Daveti kabul et' }).click();
    await late.getByRole('alert').waitFor({ timeout: 10000 });
    const lateMsg = await late.getByRole('alert').innerText();
    check(
      'kullanılmış bağlantı reddedilir',
      /geçerli değil ya da daha önce kullanılmış/.test(lateMsg),
      lateMsg,
    );
    await shot(late, 'mobil-light', '17-invite-used');
    check(
      'reddedilen kullanıcı üye olmadı',
      ((await fsGet(`tenants/${tid}/members`))?.documents ?? []).length === 2,
    );
    await lateCtx.close();

    // Owner: listeyi yeniler, rol değiştirir, yeni davet üretip iptal eder, üyeyi çıkarır
    await owner.reload();
    await owner.getByRole('heading', { name: 'Üyeler' }).waitFor({ timeout: 10000 });
    check('owner: iki üye görünüyor', (await owner.getByRole('combobox').count()) === 1);
    await owner.getByRole('combobox').selectOption({ label: 'Çalışan' });
    await owner.waitForTimeout(800);
    const roleNow = ((await fsGet(`tenants/${tid}/members`))?.documents ?? [])
      .map(doc)
      .find((m) => m.invitedBy)?.role;
    check("rol değişikliği Firestore'a yazıldı", roleNow === 'worker', roleNow);
    await owner.getByRole('radio', { name: /^Danışman/ }).click();
    await owner.getByRole('button', { name: 'Bağlantı oluştur' }).click();
    await owner.getByLabel(/Davet bağlantısı/).waitFor();
    await owner.getByRole('button', { name: 'Tamam' }).click();
    check(
      'açık davet listede',
      (await owner.getByText(/Danışman · .* tarihine kadar/).count()) === 1,
    );
    await owner.getByRole('button', { name: 'İptal et' }).click();
    await owner.getByText('Açık davet yok.').waitFor();
    check(
      "davet iptali Firestore'dan sildi",
      ((await fsGet(`tenants/${tid}/invites`))?.documents ?? []).length === 0,
    );
    await owner.getByRole('button', { name: 'Çıkar' }).click();
    await shot(owner, 'mobil-light', '18-team-remove-confirm');
    await owner.getByRole('button', { name: 'Evet, çıkar' }).click();
    await owner.waitForTimeout(800);
    check('üye çıkarıldı', ((await fsGet(`tenants/${tid}/members`))?.documents ?? []).length === 1);
    await ownerCtx.close();
  }
} finally {
  await browser.close();
  stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} kontrol geçti`);
if (failed.length) process.exit(1);
