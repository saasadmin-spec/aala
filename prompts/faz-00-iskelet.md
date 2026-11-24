# Faz 00 — Proje İskeleti

**Önce oku:** `CLAUDE.md`, `docs/02-mimari.md`, `docs/KARARLAR.md`

## Hedef
Boş ama çalışan bir monorepo: PWA kabuğu açılıyor, emulator çalışıyor, testler ve lint yeşil.

## Görevler
1. pnpm workspaces: `apps/web`, `packages/domain`, `packages/ai`, `packages/reports`, `functions`.
   Ortak `tsconfig.base.json` (strict), ESLint, Prettier.
2. `apps/web`: React + Vite + TypeScript + Tailwind + `vite-plugin-pwa` (manifest Türkçe, ikonlar
   yer tutucu, `display: standalone`). React Router ile iki yerleşim: `MobileShell` ve `DesktopShell`
   (ekran genişliğine göre).
3. Firebase: `firebase.json`, emulator (auth, firestore, functions, storage), `firestore.rules`
   (varsayılan: her şey kapalı), `storage.rules`, `firestore.indexes.json`. `.env.example` ile
   üç ortam (dev/staging/prod) yapılandırması; anahtarlar koda girmez.
4. Firestore istemcisi: `persistentLocalCache` + çoklu sekme yöneticisi; geliştirme modunda
   okuma/yazma sayan `readCounter` sarmalayıcısı.
5. `packages/domain/date.ts`: `ISODate` yardımcıları (gün ekleme, fark, Europe/Istanbul bugünü) + testleri.
6. Betikler: `dev`, `test`, `test:rules`, `lint`, `typecheck`, `eval:voice` (şimdilik boş iskelet).
7. `apps/web/src/i18n/tr.ts` ve basit `t()` yardımcısı.
8. Basit CI (GitHub Actions): lint, typecheck, test.

## Kabul ölçütleri
- `pnpm dev` ile uygulama telefonda (yerel ağ) açılıyor ve "ana ekrana ekle" yapılabiliyor.
- `pnpm test` ve `pnpm test:rules` geçiyor (en az bir örnek kural testi: kimliksiz okuma reddedilir).
- `CLAUDE.md` içindeki komutlar gerçekte çalışıyor; değilse güncellendi.
- `KARARLAR.md` K003 için kullanıcıya soru soruldu ve kayıt düşüldü.
