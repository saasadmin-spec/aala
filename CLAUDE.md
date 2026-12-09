# Sürü Asistanı — Claude Code Proje Talimatları

> Çalışma adı: "Sürü Asistanı". Küçük ve orta ölçekli aile işletmeleri için, ses ve fotoğrafla
> veri girilen, mobil öncelikli, çok kiracılı (multi-tenant) bir sürü ve çiftlik yönetimi PWA'sı.
> Ürün sahibi kendisi de 20 başlık bir süt işletmesi işletiyor; gerçek saha verisi ve
> karma (tarım + hayvancılık) pilot işletmelerden anında geri bildirim mevcut.

## Çalışma biçimin

- Her göreve başlamadan önce ilgili dokümanı oku (aşağıdaki "Referanslar"). Okumadan kod yazma.
- Önce plan sun, onay al, sonra kodla. Planda: etkilenen dosyalar, veri modeli değişikliği,
  **tahmini Firestore okuma/yazma maliyeti**, eklenecek testler.
- Büyük işleri en fazla ~300 satırlık değişikliklere böl. Her adım sonunda testler yeşil olmalı.
- Emin olmadığın alan bilgisi (veterinerlik, besleme, mevzuat) varsa uydurma; `TODO(uzman)`
  ile işaretle ve kullanıcıya sor.
- Oturum sonunda `docs/ILERLEME.md` dosyasını güncelle; mimari kararları `docs/KARARLAR.md`'ye yaz.

## Değişmez ilkeler (bunlarla çelişen bir istek gelirse önce uyar)

1. **Ses ve fotoğraf önce.** Mobilde her kayıt ana ekrandaki büyük butondan girilebilmeli.
   Formlar sadece yedek ve düzeltme aracıdır. Menüde gezinmeyi gerektiren akış tasarlama.
2. **Onay kartı olmadan yapay zekâ çıktısı veritabanına yazılmaz.** Model yalnızca öneri üretir.
3. **Hesaplamalar deterministiktir.** Biyolojik takvim, görevler, KPI'lar, maliyet ve rasyon
   hesapları `packages/domain` içindeki saf TypeScript fonksiyonlarıyla yapılır. LLM hesap yapmaz,
   tarih üretmez; sadece girdiyi yapılandırır, rapor seçer ve sonucu açıklar.
4. **Firestore bütçesi bir özellik gereksinimidir.** Bkz. "Firestore kuralları". Bütçeyi aşan
   tasarım, çalışsa bile hatalıdır.
5. **Çevrimdışı önce.** Ahırda ve tarlada internet yok sayılır. Kayıt çevrimdışı girilebilmeli,
   ses kayıtları kuyruğa alınmalı, bağlantı gelince işlenmeli.
6. **Kiracı izolasyonu.** Tüm iş verisi `tenants/{tenantId}/...` altında. Her yeni koleksiyon için
   güvenlik kuralı ve kural testi zorunlu.
7. **Veteriner sınırı.** Uygulama ilaç dozu, teşhis veya ilaç arınma süresi önermez. Kullanıcının
   girdiği tedavi kaydındaki arınma bitiş tarihini takip eder ve uyarı üretir. Sağlık sorularında
   protokol bilgisi verir ve veteriner hekime yönlendirir.
8. **Modülerlik.** Ortak çekirdek + modüller (`livestock`, `crop`). Tenant dokümanındaki
   `modules` bayrakları dışında modül bilgisi kod içine dağıtılmaz.

## Teknoloji yığını

- pnpm workspaces monorepo, TypeScript `strict`, ESLint + Prettier
- `apps/web`: React + Vite + `vite-plugin-pwa`, React Router, Tailwind CSS, Zustand (UI durumu)
- `packages/domain`: tipler, zod şemaları, olay modeli, kural motoru, KPI hesapları (Firebase bağımlılığı YOK)
- `packages/ai`: `AiProvider` arayüzü + araç (tool) şemaları; varsayılan uygulama Firebase AI Logic (Gemini)
- `packages/reports`: rapor bileşen kataloğu (Recharts) + parametre şemaları
- `functions/`: Cloud Functions v2 (zamanlanmış görevler, FCM, custom claims, hava durumu, özet mutabakatı)
- Firebase: Auth (Google + e-posta bağlantısı; SMS ile giriş şimdilik yok), Firestore (kalıcı yerel önbellek açık),
  Storage, Cloud Messaging, App Check. Plan: Blaze + bütçe alarmı (ücretsiz kotalar içinde kalmak hedef).
- Test: Vitest (domain/ai/reports), `@firebase/rules-unit-testing` + Emulator Suite, Playwright (kritik akışlar)
- Model adları ve bölge ayarları koda gömülmez; `config/` üzerinden okunur.

## Klasör yapısı

```
apps/web/            PWA (mobil akışlar + masaüstü yerleşimi aynı kod tabanında)
packages/domain/     saf iş mantığı — en çok test burada
packages/ai/         sağlayıcı soyutlaması, prompt şablonları, araç şemaları, değerlendirme betiği
packages/reports/    rapor kataloğu
functions/           sunucu tarafı işler
firestore.rules  storage.rules  firestore.indexes.json
tests/fixtures/      örnek sürü (gerçek işletme kompozisyonu), sesli ifade veri seti
docs/  prompts/      tasarım dokümanları ve faz promptları
```

## Komutlar

```
pnpm install
pnpm dev                 # web (Vite, yerel ağda --host)
pnpm dev:emulators       # Firebase Emulator Suite (ayrı terminal; Java gerekir)
pnpm test                # tüm Vitest testleri
pnpm test:rules          # güvenlik kuralı testleri (emulator)
pnpm eval:voice          # sesli ifade veri setine karşı niyet çözümleme değerlendirmesi
pnpm lint && pnpm typecheck
```
(Faz 00'da oluşturuldu ve doğrulandı; değişirse burayı güncelle. `pnpm format` yalnızca kodu biçimlendirir; `.md` dosyaları `.prettierignore`'dadır.)

## Firestore kuralları

- Hedef: aktif bir tenant için günlük ortalama **≤ 400 okuma, ≤ 80 yazma**.
- Ana ekran yalnızca `tenants/{t}/summary/current` dokümanını dinler (tek `onSnapshot`).
- Hayvan listesi, aktif görevler ve son KPI'lar bu özet dokümanında kompakt tutulur. 1 MiB sınırını
  izle; hayvan başına ≤ 400 bayt hedefle.
- Başka hiçbir koleksiyonda canlı dinleyici kurma. Liste sorgularında `limit` + sayfalama zorunlu.
- Raporlar ham olayları değil, aylık özet dokümanlarını (`stats/{YYYY-MM}`) okur.
- Bir kayıt = tek `writeBatch`: olay + hayvan durumu + özet + görevler birlikte yazılır.
- Paylaşılan veri (hava durumu vb.) tenant başına değil, bölge ızgarası başına bir kez çekilir.
- Geliştirme modunda okuma/yazma sayacı açık; her PR planında yeni sorguların tahmini maliyeti yazılır.

## Kod ve dil kuralları

- Kod tanımlayıcıları, koleksiyon ve alan adları **İngilizce**; arayüz metinleri **Türkçe**.
  Alan terimlerinin karşılıkları `docs/08-sozluk.md`'de. Yeni terim icat etmeden önce sözlüğe bak, ekle.
- Arayüz metinleri doğrudan JSX'e yazılmaz, `apps/web/src/i18n/tr.ts` anahtarlarından gelir.
- Yeni ekran/bileşen yapmadan önce `docs/09-tasarim-dili.md`'yi oku. Yalnızca tasarım token'larını kullan;
  ham hex renk ve Tailwind varsayılan renkleri yasak. Her yeni ekranın ekran görüntüsünü alıp öz-eleştiri yap.
- Biyolojik tarihler `YYYY-MM-DD` string olarak saklanır; saat dilimi `Europe/Istanbul`.
  `Date` nesnesiyle gün aritmetiği yapma; `packages/domain/date.ts` yardımcılarını kullan.
- Olaylar silinmez: hatalı olay `voidedAt` ile iptal edilir, düzeltilmiş olay yeni kayıt olarak yazılır.
- Tüm dış girdiler (AI çıktısı dahil) zod ile doğrulanır.
- `any` yasak. Domain fonksiyonları yan etkisiz olmalı; `today` parametre olarak verilir.

## Test kuralları

- Kural motorundaki her kuralın: mutlu yol, sınır günü, eksik veri ve iptal/geri alma testleri olur.
- `tests/fixtures/herd-pilot.ts` (ürün sahibinin gerçek sürü kompozisyonu) her kural değişikliğinde çalışır.
- Yeni koleksiyon = yeni kural testi (başka tenant okuyamaz/yazamaz senaryosu dahil).
- AI katmanında canlı modele bağlı birim testi yazma; `pnpm eval:voice` ayrı çalışır ve sonuç raporlar.

## Yapma

- LLM'e tarih, doz, KPI veya maliyet hesaplatma.
- Kullanıcı onayı olmadan AI çıktısını kaydetme.
- `localStorage` ile iş verisi saklama (Firestore önbelleği ve IndexedDB kuyruğu kullanılır).
- Ses dosyalarını varsayılan olarak saklama (KVKK; yalnızca açık rıza ile).
- Ücretli bir servise (SMS, ücretli API) bağımlılık eklemeden önce sormadan ilerleme.

## Referanslar (ilgili işe başlamadan oku)

- Ürün vizyonu ve fazlar: `docs/01-urun-vizyonu.md`
- Mimari, çok kiracılık, maliyet: `docs/02-mimari.md`
- Veri modeli: `docs/03-veri-modeli.md`
- Ses ve fotoğraf girişi: `docs/04-ses-ve-fotograf-girisi.md`
- Kural motoru ve biyolojik takvim: `docs/05-kural-motoru.md`
- KPI tanımları: `docs/06-kpi-tanimlari.md`
- Bitkisel üretim modülü: `docs/07-bitkisel-uretim.md`
- Terim sözlüğü: `docs/08-sozluk.md`
- Tasarım dili (renk, tipografi, bileşenler, mikro kopya): `docs/09-tasarim-dili.md`
- Onboarding ve `applyOnboarding()`: `docs/10-onboarding.md`
- İlerleme ve kararlar: `docs/ILERLEME.md`, `docs/KARARLAR.md`
- Faz promptları: `prompts/` (slash komutu: `/faz 03`)
