# Mimari Karar Kayıtları (ADR)

Biçim: `## KNNN — Başlık` / Tarih / Durum (önerildi, kabul, değişti) / Bağlam / Karar / Sonuçlar

## K001 — Yazmalar istemciden, mutabakat sunucuda
Durum: kabul (başlangıç). Bkz. `02-mimari.md` "Neden yazmalar istemciden?".

## K002 — AI sağlayıcısı soyutlanır
Durum: kabul. `AiProvider` arayüzü; ilk uygulama Firebase AI Logic (Gemini). Model adı `config/`'te.
Ses girişini doğrudan anlayan ve fonksiyon çağrısı destekleyen bir model şart.

## K003 — Firestore konumu
Tarih: 2026-11-24 / Durum: kabul
Karar: `europe-west1` (Belçika). Sonradan değiştirilemez. Functions ve AI Logic bölgeleri de buna göre seçilir.

## K004 — Hava durumu sağlayıcısı
Durum: karar bekliyor (ticari kullanım lisansı kontrol edilecek).

## K005 — Olay her zaman kabul edilir, özet toleranslı yazılır
Tarih: 2026-11-24 / Durum: kabul
Bağlam: `summary.version` +1 kuralı çevrimdışı iki cihazda batch'in reddedilmesine ve onaylı olayın kaybına yol açar.
Karar: `events` append-only ve her zaman kabul edilir. Özet yazımında sıkı +1 kuralı yerine çakışmaya dayanıklı
kural (`version` ≥ mevcut) kullanılır; bozulan özet mutabakatla onarılır. Reddedilen yazma sessizce kaybolmaz: istemci hatayı yakalayıp kullanıcıya gösterir.
Sonuç: `docs/03` yazma deseni ve Faz 04 buna göre güncellenecek.

## K006 — Mutabakat örneklemeli, yaşa bağlı geçişler istemcide
Durum: kabul. Gece mutabakatı yalnızca o gün değişen (dirty) hayvanları ve rastgele örneklemi doğrular; tüm olayları taramaz (okuma bütçesi).
Yaş kaynaklı aşama geçişleri (R-HEIFER-01, R-CALF-02) yazılmaz, okuma anında `today` ile hesaplanır.

## K007 — Hayvan dokümanında kompakt yaşam çizgisi
Durum: kabul. Hayvan dokümanı son N anahtar üreme/sağlık olayını taşır; `deriveAnimal` ek okuma yapmadan ve çevrimdışı çalışır.
Geriye dönük düzeltmede yalnızca gerektiğinde olay geçmişi okunur.

## K008 — Sağım oturumu tek olay
Durum: kabul. `milk_session` tek olay dokümanı (ölçüm dizisi) yazılır; `milk_test`'te hayvan dokümanı güncellenmez.
Analitik (onay/düzeltme oranı) Firestore'a olay olarak değil `rawInputs` sonucuna veya Firebase Analytics'e yazılır.

## K009 — Tenant oluşturma callable Function ile
Durum: kabul. Custom claims gecikmesi nedeniyle tenant, owner üyeliği ve ilk özet callable Function ile oluşturulur; istemci token'ı yeniler.

## K010 — Faz sırası
Durum: kabul. Sıra: 00 → 05a → 02 → 01 (01a/01b/01c) → ses eval spike → 03 → 04 → 05 → 06 → …
Gerekçe: 01, 02'deki şemalara ve 05a token'larına bağımlı; ses doğruluğu en riskli varsayım olduğu için erken ölçülür.

## K011 — AI veri işleme ve KVKK
Durum: önerildi. Ses yurt dışına aktarılabilir: aydınlatma/açık rıza metninde belirtilir; ücretli katman ve sağlayıcının veri kullanım koşulları üretimden önce doğrulanır.
Araç çıktısına `transcript` alanı zorunlu eklenir. Model adı Remote Config'ten okunur.

## K012 — Ortamlar ve dev projesi
Tarih: 2026-11-24 / Durum: kabul (dev), staging/prod bekliyor
Karar: `aala-1a8bb` projesi **dev** ortamıdır (Blaze, Firestore `europe-west1`, production-mode kurallar). Staging ve prod ayrı Firebase projeleri olarak,
pilotlardan önce açılır. Testler emulator'da `demo-suru` kimliğiyle çalışır.
