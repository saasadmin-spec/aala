# Devir Notu — Sürü Asistanı

Tarih: 2026-12-16. Yerelde devam etmek için hazırlandı. Önce `CLAUDE.md`'yi, sonra bu dosyayı okuyun.
Ayrıntı: `docs/ILERLEME.md` (günlük), `docs/KARARLAR.md` (K001–K021), `docs/DAGITIM.md` (dağıtım).

## 1. Projenin amacı

Küçük ve orta ölçekli aile işletmeleri (süt sığırcılığı, karma tarım + hayvancılık) için ses ve
fotoğrafla veri girilen, mobil öncelikli, çok kiracılı sürü ve çiftlik yönetimi PWA'sı.
Ürün sahibi 20 başlık bir süt işletmesi işletiyor. Değişmez ilkeler `CLAUDE.md`'de:
ses/fotoğraf önce, onay kartı olmadan AI çıktısı yazılmaz, hesaplar deterministik (`packages/domain`),
Firestore bütçesi (≤400 okuma / ≤80 yazma günlük), çevrimdışı önce, kiracı izolasyonu,
veteriner sınırı (doz/teşhis önerilmez), modülerlik.

Teknoloji: pnpm monorepo, TS strict, React + Vite PWA (`apps/web`), `packages/domain`,
Cloud Functions v2 (`functions/`, bölge `europe-west1`), Firebase (Auth, Firestore, Storage),
Vercel (web), Vitest + Emulator Suite + Playwright.

## 2. Şu ana kadar yapılanlar

| Alan | Durum |
|---|---|
| Faz 00 iskelet, 02 domain çekirdeği, 05a tasarım sistemi | tamam (05a saha testi bekliyor) |
| Faz 01 auth, tenant, onboarding (01a–01c-2) | tamam: giriş, onboarding, profil düzenleme, davet/ekip, işletme değiştirici, logo |
| Bu oturum: "Her sağımda" ölçüm seçeneği (PR #4) | birleşti |
| Bu oturum: adlandırılmış sağım seansı `milking` (K021, PR #4) | birleşti |
| Dağıtım | Firebase projesi `aala-1a8bb`; Firestore/Storage kuralları, Auth sağlayıcıları, Vercel değişkenleri kullanıcı tarafından tamamlandı (kullanıcı beyanı); 4 fonksiyon dağıtıldı; `createTenant`/`createInvite`/`acceptInvite` için `allUsers` invoker verildi |

Son doğrulanan test sayıları: domain 227, web 102, functions 33, fixtures 31, kural testleri 125, E2E 72
(E2E son değişikliklerde yeniden çalıştırılmadı).

Birleşmiş PR'lar: #2 (Faz 01), #3 (functions predeploy), #4 (süt ölçümü + seans).

## 3. Alınan kararlar (özet)

Tam metin `docs/KARARLAR.md`. Bu oturumun ve dağıtımın öne çıkanları:
- **K020** Davet: `/davet/{tenantId}/{kod}`, 128 bit kod, doküman kimliği = SHA-256(kod), 7 gün, tek kullanım, ≤20 üye; üyelik yalnızca sunucudan oluşur.
- **K021** Sağım seansı numara değil ad: `morning | noon | evening | day`. 2 sağımda sabah/akşam, 3 sağımda sabah/öğlen/akşam; `day` seanssız gün toplamı. Geçerlilik `isValidMilking(milking, milkingsPerDay)` ile uygulama katmanında.
- `testDayFrequency`: `every_milking | weekly | twice_monthly | monthly` (varsayılan `twice_monthly`). Şu an yalnızca ayar; görev üretmez.
- Storage: yalnızca `tenants/{t}/logo`, rol claim'den, ≤200 KB, webp/jpeg.
- Functions paketi esbuild ile `dist-functions`; `pnpm --filter @suru/functions build:deploy` bağımlılıkları kurar.
- Kurallar/Storage kuralları konsoldan yapıştırılır (kullanıcı tercihi, CLI değil).
- Alan bilgisi uydurulmaz, `TODO(uzman)` ile işaretlenir.

## 4. Yarım kalan işler

1. **Functions'ın güncel koddan yeniden dağıtımı.** Canlı web (PR #4 sonrası) `testDayFrequency: "every_milking"` gönderiyor, ancak dağıtılmış `createTenant` eski şemayla reddediyor ("Cevaplarda bir sorun var", `INVALID_ARGUMENT`). Kullanıcı Cloud Shell'de güncel `main`'i indirip dağıtıyordu (`pnpm` kurulumu aşamasında); sonuç doğrulanmadı. Dağıtım sonrası onboarding'in son adımı yeniden denenmeli (aynı `requestId` ile çift kayıt oluşmaz).
2. **Duman testi hiç tamamlanmadı:** giriş → onboarding → Firestore'da `tenants/{id}` → logo → davet akışı (canlıda).
3. `onMemberWrite` ilk Eventarc izni isteyebilir; claim güncellenmezse compute hesabına `roles/eventarc.eventReceiver`.
4. Org politikası: `iam.allowedPolicyMemberDomains` proje `aala-1a8bb` için "allowAll" ile geçersiz kılındı (kuruluş `bianalytic.net`). Cloud Shell'de `billing/quota_project` ayarı değişti.
5. Hata ekranı iyileştirmesi (öneri, plan sunulmadı): onboarding son adımında sunucu hatası hangi cevapta olduğunu göstermiyor; alan adı gösterilip ilgili adıma dönülmeli.
6. Sürüm uyumsuzluğu önlemi (öneri): `docs/DAGITIM.md`'ye "şema/domain değişince web + `firebase deploy --only functions` birlikte" uyarısı.
7. Firebase web API anahtarını yalnızca `aala-weld.vercel.app` alan adına kısıtlamak (repo artık public).
8. Kullanıcı tarafı bekleyenler: `tests/fixtures/herd-pilot.ts` UYDURMA verinin gerçek sürüyle değiştirilmesi; KVKK aydınlatma metni (`CONSENT_TEXT_VERSION = 'taslak-0'`, `TODO(uzman)`); Vercel Hobby→Pro (ticari pilottan önce); App Check (Faz 04 öncesi); 05a saha testi.

## 5. Sıradaki adımlar

1. Yarım kalan 1–2'yi bitirip canlı duman testini geçin; E2E'yi yerelde yeniden çalıştırın (`pnpm test:e2e`).
2. Karar K010'a göre: **ses değerlendirme spike'ı** (`pnpm eval:voice`, iOS PWA mikrofon testi dahil), ardından **Faz 03 kural motoru**, Faz 04 veri katmanı, 05 ana ekran, 06 ses girişi …
3. Faz 03/04'te K021'i kullanın: seans seçimi arayüzü (`allowedMilkings`), aynı gün + aynı seans için `replacesEventId` ile düzeltme, delta KPI'ları aynı seansı karşılaştırır.
4. Her göreve `CLAUDE.md`'deki akışla başlayın: ilgili dokümanı oku, plan sun (etkilenen dosyalar, veri modeli, tahmini Firestore maliyeti, testler), onay al, ≤300 satırlık adımlarla kodla, oturum sonunda `docs/ILERLEME.md` ve `docs/KARARLAR.md`.

## 6. Ortam değişkenleri (yalnızca adlar)

Web (Vercel ve yerel `.env.local`; örnek: `.env.example`):
- `VITE_APP_ENV` (dev | staging | prod)
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_APP_CHECK_SITE_KEY` (Faz 04 öncesi)
- `VITE_USE_EMULATORS` (yerelde `true`; canlıda mutlaka `false`)

Emulator/test: `FIRESTORE_EMULATOR_HOST`; E2E/komut dosyaları `FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY` okuyabilir (emulator için `demo-suru`).
Functions çalışma zamanında özel değişken kullanmaz (Firebase Admin varsayılan kimliği).

Gizli anahtar, servis hesabı dosyası veya `.env` repoya girmemeli (repo public).

## 7. Yerelde başlangıç

```bash
pnpm install
pnpm lint && pnpm typecheck && pnpm test
pnpm test:rules        # Java + emulator gerekir
pnpm test:e2e
pnpm dev
```

Notlar: `firebase` komutu için `pnpm exec firebase`; takılı kalan emulator için `pkill -f cloud-firestore-emulator`.
Fonksiyon dağıtımı: `firebase deploy --only functions --project aala-1a8bb` (önce `pnpm install`). PR ve dal kuralları: ürün sahibi "PR'ı aç" demedikçe PR açılmaz; force-push yok.
