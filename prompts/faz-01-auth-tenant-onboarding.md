# Faz 01 — Kimlik, İşletme (Tenant) ve Onboarding

**Önce oku:** `docs/10-onboarding.md` (tamamı), `docs/02-mimari.md` (çok kiracılık, roller),
`docs/03-veri-modeli.md`, `docs/09-tasarim-dili.md`

## Hedef
Kullanıcı giriş yapar, birkaç dakikalık sorularla işletmesini oluşturur ve uygulama cevaplara göre
kendini hazırlar. Kiracı izolasyonu testlerle kanıtlı.

## Görevler
1. Auth: Google ile giriş + e-posta bağlantısı. `users/{uid}` profili.
2. `packages/domain/onboarding`: `OnboardingAnswers` zod şeması ve **`applyOnboarding()`** saf
   fonksiyonu (`docs/10`'daki çıktı yapısı ve kurallar). Önce `docs/10`'daki 6 test senaryosunu yaz.
3. Onboarding ekranları (`docs/10` "İlk açılış akışı"): koşullu adımlar, ilerleme çubuğu,
   "Şimdilik geç", her ekranda sesle cevap (Faz 06 hazır değilse mikrofon düğmesi pasif ve gizli).
   Logo yükleme: istemcide yeniden boyutlandırma, Storage'da tenant yolu altında.
4. Tenant oluşturma tek işlemde: `tenants/{t}` (`profile`, `modules`, `features`, `settings`,
   `onboarding`), `members/{uid}` (owner), ekipman taslakları, kurulum kartları (`tasks`),
   `summary/current` ilk sürümü.
5. Özet ekranı: `summaryLines` + "İlk küpenin fotoğrafını çekin" (Faz 07 hazır değilse "İlk hayvanı ekleyin" formu).
6. Ayarlar > İşletme profili: tüm cevaplar düzenlenebilir; kaydedince `applyOnboarding()` yeniden
   çalışır, değişen özellikler kullanıcıya bir cümleyle söylenir ("Sağım modu kapatıldı; eski ölçümler duruyor").
7. Cloud Function `onMemberWrite` → custom claims `{ t: { [tenantId]: role } }`.
8. Davet: bağlantı/kod ile üye ekleme, rol seçimi (owner, manager, worker, vet, advisor).
9. Birden fazla işletmeye üye kullanıcılar için işletme değiştirici.
10. Güvenlik kuralları: `tenants/{t}/**` yalnızca claim'de o tenant olan; rol bazlı yazma;
    `profile` ve `modules` yalnızca owner yazabilir.

## Kabul ölçütleri
- `applyOnboarding()` testleri (6 senaryo) geçiyor; satır kapsamı ≥ %95.
- Kural testleri: A işletmesi üyesi B'yi okuyamaz/yazamaz; worker finans okuyamaz; advisor yazamaz;
  `crop: false` iken crop koleksiyonlarına yazma reddedilir.
- Ürün sahibinin işletmesi için onboarding telefonda 3 dakikanın altında tamamlanıyor ve özet
  ekranı beklenen ayarları gösteriyor (sağım modu açık, tarım kapalı, test günü ayda 2).
- Tüm sorular atlandığında uygulama çalışır durumda ve kurulum kartları Bugün listesinde günlere yayılmış.
