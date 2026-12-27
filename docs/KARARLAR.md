# Mimari Karar Kayıtları (ADR)

Biçim: `## KNNN — Başlık` / Tarih / Durum (önerildi, kabul, değişti) / Bağlam / Karar / Sonuçlar

## K001 — Yazmalar istemciden, mutabakat sunucuda
Durum: kabul (başlangıç). Bkz. `02-mimari.md` "Neden yazmalar istemciden?".

## K002 — AI sağlayıcısı soyutlanır
Durum: kabul. `AiProvider` arayüzü; ilk uygulama Firebase AI Logic (Gemini). Model adı `config/`'te.
Ses girişini doğrudan anlayan ve fonksiyon çağrısı destekleyen bir model şart.

## K003 — Firestore konumu
Tarih: 2026-11-24 / Durum: kabul
Karar: `europe-west1` (Belçika). Sonradan değiştirilemez. Functions ve AI Logic bölgeleri de buna göre seçilir (AI için istisna: bkz. K023).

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

## K013 — Tasarım sistemi (Faz 05a) kararları
Tarih: 2026-11-24 / Durum: kabul
- **Font:** Archivo değişken font (`wght` 100–900, `wdth` 62–125), yerel paket (`latin` + `latin-ext` woff2, OFL). Türkçe karakterler iki alt kümeye bölünmüş
  (`latin`: ı ç Ç ö Ö ü Ü; `latin-ext`: ğ Ğ ş Ş İ); ikisi birlikte 12 harfin hepsini kapsar (fontTools ile doğrulandı). `tnum` özelliği `latin` dosyasında (rakamlar orada). Alternatif aileye gerek yok.
- **`--steel-text`:** `docs/09`'daki `--steel` (#6F7A75) ikincil metin için AA'yı geçemiyor (açık temada 3,91–4,45:1). `--steel` yalnızca çizgi/simge içindir;
  ikincil metin `--steel-text` kullanır (açık: #5C6661, 5,2:1; koyu: `--steel` ile aynı).
- **`--alarm-on-tag`:** Küpe sarısı temadan bağımsız olduğundan arınma noktası sabit #C2362B (3,25:1); koyu temadaki açık kızıl sarı üstünde okunmuyordu (1,84:1).
- **Aşama renkleri koyu tema:** açılmış karşılıklar tanımlandı (`tokens.css`). Açık temada `--stage-suckling` beyaz üstünde 2,24:1; metin dışı şerit ve her zaman ad/kısaltma ile birlikte kullanıldığı için yalnızca uyarı.
- **Aşama rozeti ve küpe şeridi:** renk şerit olarak taşınır, metin her zaman `--ink` (aşama renkleri üzerinde metin kontrastı tutmaz).
- **Doğrulama:** `pnpm check:tokens` (ham renk + kontrast), `pnpm check:design` (Playwright; font, tnum, ≥56 px dokunma hedefi, taşma, ekran görüntüleri `docs/screenshots/05a/`). `pnpm lint` token denetimini içerir.

## K014 — Web uygulaması Vercel'de barındırılır
Tarih: 2026-12-09 / Durum: kabul (Hobby ile başlangıç)
Bağlam: PWA statik bir SPA; backend (Auth, Firestore, Storage, Functions, FCM, AI Logic) Firebase'de kalıyor.
Karar: `apps/web` Vercel'e dağıtılır; kökteki `vercel.json` monorepo derlemesini (`pnpm --filter @suru/web build` → `apps/web/dist`), SPA yönlendirmesini,
servis çalışanı/manifest için `no-cache` ve `assets/` için `immutable` başlıklarını, `Permissions-Policy` (mikrofon/kamera `self`) tanımlar.
`VITE_FIREBASE_*` değerleri Vercel ortam değişkenleridir (Production/Preview); repoya girmez. Firebase Auth "Authorized domains" listesine Vercel alan adları eklenir.
Sonuçlar:
- **Vercel Hobby ticari kullanıma izin vermez:** pilot işletmelere gerçek ürün olarak açmadan önce Pro plana geçilir (ücretli servis, ürün sahibi onayı).
- Sıkı CSP Faz 06'da (Firebase/AI Logic bağlantı adresleri netleşince) eklenecek.
- Üretim dalı `main`; diğer dallar Preview. Preview ve Production şimdilik aynı Firebase dev projesine (`aala-1a8bb`) bağlı; staging/prod projeleri açılınca ortam değişkenleri ayrılır.
- Bildirimler (FCM) için Vercel alan adında `firebase-messaging-sw.js` kök yolunda servis edilmelidir (Faz 09'da `vercel.json` başlıkları gözden geçirilecek).

## K015 — Domain şema kararları (Faz 02)
Tarih: 2026-12-09 / Durum: kabul
- zod 4 kullanılır; olaylar ayrık birleşim + `superRefine`. Para yalnızca `transaction`'da.
- Firestore iç içe dizi desteklemediği için özet hayvanları `{id, tag, stage, repro, flags?, next?}` nesnesidir (tuple değil).
- `milk_test` yalnızca AI girdisidir; kayıt `milk_session` olarak yazılır (Faz 04/06'da birleştirilecek).
- Süt ve et arınma tarihleri ayrıdır; ikisi de kullanıcı girdisidir (veteriner sınırı).
- Fikstür verisi uydurmadır; gerçek sürü kompozisyonu ürün sahibince sonra sağlanır.

## K016 — applyOnboarding tasarımı (Faz 01a)
Tarih: 2026-12-09 / Durum: kabul
- Cevap yoksa güvenli varsayılan: hayvancılık açık, tarım kapalı, süt yönü, 2 sağım (05:30/17:30); sağım modu yalnızca ölçer varsa açılır.
- Fonksiyon `today` alır (kart vade tarihleri için); çıktı i18n anahtarı + parametre döndürür, metin üretmez.
- `changes` çıktısı yeniden çalıştırmada değişen modül/özellikleri bildirir; çıktıda silme yoktur (veri korunur).

## K017 — Rol yetkileri tek kaynak, plan alanı
Tarih: 2026-12-09 / Durum: kabul
- `packages/domain/tenant/permissions.ts` rol matrisinin tek kaynağıdır; `firestore.rules` ile eşleşmesi kural testleriyle sınanır.
- Tenant `plan` şimdilik sabit `'pilot'`; ücretli plan modeli ürün sahibiyle netleşince değişir.
- Claims 1000 bayt sınırı: 100 bayt pay bırakılır (~20 işletme); aşılırsa claim yazılmaz, `users/{uid}.claimsOverflow` işaretlenir.
- Tenant ve owner üyeliği yalnızca callable Function ile oluşturulur; rol sunucuda atanır (K009).

## K018 — Functions dağıtım paketi ve idempotent tenant oluşturma
Tarih: 2026-12-09 / Durum: kabul
- Functions kaynağı `functions/`, dağıtılan paket `dist-functions/` (esbuild ile domain gömülü); böylece monorepo workspace bağımlılığı Cloud Build'de sorun çıkarmaz.
- `createTenant` istemci üretimli `requestId` ister; işletme kimliği deterministik olduğundan ağ yeniden denemeleri çift işletme ve çift kota harcaması üretmez.
- Custom claims hem callable içinde (hemen) hem `onMemberWrite`'ta (genel yol, idempotent) yazılır. Eşzamanlı iki üyelik yazımında son yazan kazanabilir; trigger yeniden çalışınca düzelir.

## K019 — Güvenlik kuralları ilkeleri
Tarih: 2026-12-09 / Durum: kabul
- Rol claim'inden (`request.auth.token.t[tenantId]`) okunur; claim yoksa/geçersizse erişim yok. Kural dosyası `permissions.ts` ile test üzerinden senkron tutulur.
- Kota ve yetki alanlarını taşıyan dokümanlar (`users`, `tenants.plan`) istemciden oluşturulamaz; sunucu (Admin SDK) kuralları atlar.
- Olaylar append-only: silme yok, yalnızca `voidedAt/voidedBy`. Olay `createdBy` oturum açan kullanıcı olmak zorunda.
- Modül bayrağı kuralda `get(tenant)` ile okunur (yalnızca crop yazımlarında, +1 okuma); modül kapanınca eski veri okunur kalır.

## K020 — Davet ile üye ekleme (01c-2)
Tarih: 2026-12-09 / Durum: kabul (Adım 2: sunucu tarafı; arayüz Adım 3)
- Davet bağlantısı `/davet/{tenantId}/{kod}`; kod 128 bit rastgele (base64url, 22 karakter). Firestore'da kodun kendisi değil SHA-256 özeti doküman kimliğidir (`tenants/{t}/invites/{özet}`); veri tabanı sızsa bile bağlantı üretilemez.
- Bağlantı sahibi gizli anahtardır; davet e-postaya veya hesaba bağlanmaz (WhatsApp ile paylaşım kolaylığı için). Karşılığında: 7 gün süre, tek kullanım, owner iptal edebilir. Bağlantıyı ele geçiren ilk kişi katılır; owner üye listesinden çıkarabilir.
- Owner davet edilemez (sahiplik devri ayrı karar). Sınırlar: işletme başına ≤ 20 üye ve ≤ 20 açık davet; claims boyutu aşılacaksa kabul edilmez (yarım üyelik oluşmaz).
- `createInvite` ve `acceptInvite` callable'dır; yetki claim'e değil `members/{uid}` dokümanına bakar. Kabul tek transaction: üyelik oluşur, davet silinir, `users/{uid}` birleştirilir (kota sayacı ve mevcut tercih korunur). Claim hemen yazılır, `onMemberWrite` tekrarlar.
- Zaten üye olan kullanıcı daveti kabul ederse hiçbir şey değişmez (rol düşürülmez, davet tüketilmez). Var olmayan davet/işletme/yanlış kod aynı "Davet geçerli değil" yanıtını verir.
- Kurallar: `members` istemciden **oluşturulamaz** (yalnızca sunucu); owner yalnızca `role` değiştirir veya üyeyi çıkarır, kendine dokunamaz. `invites`: owner okur/siler, kimse istemciden yazamaz.
- Bilinen sınır: rol değişikliği veya üye çıkarma, kullanıcının ID token'ı yenilenene kadar (en fazla ~1 saat) claim'de eski kalır; kurallar claim'e baktığı için bu sürede yetki sunucuda da eski kalır. Hemen etkili iptal gerekirse refresh token iptali Faz 10'da değerlendirilir.
- Profil değişikliği (Adım 1): yeni kurulum kartı üretilmez, mevcut kartlar silinmez; kapanan özelliğin ayarları ve verisi korunur.
- Logo (Adım 4): tek dosya `tenants/{t}/logo`, istemci tarafında 256 px kare; Storage kuralı rolü claim'den okur (ek okuma maliyeti yok) ve biçim/boyutu zorlar. Değişiklik Kaydet'e bağlıdır; böylece profil ve dosya tutarsız kalmaz. İndirme adresi belirteçlidir (logo gizli veri değildir).
- İşletme değiştirici: ad okuması yalnızca birden fazla üyeliği olan kullanıcılar için; tercih kaydı en iyi çabayla yapılır, başarısızlık geçişi engellemez.

## K021 — Adlandırılmış sağım seansı
Tarih: 2026-12-14 / Durum: kabul
- `milk_session` ve `herd_milk_total` payload'ında `session` yerine `milking: 'morning' | 'noon' | 'evening' | 'day'` (opsiyonel). 2 sağımlı işletme sabah/akşam, 3 sağımlı işletme sabah/öğlen/akşam kullanır (ürün sahibi kararı); `day` seanssız gün toplamıdır.
- Numara (1..3) yerine ad saklanır: sağım sayısı sonradan 2↔3 değişse de eski kaydın anlamı bozulmaz; sesli girişteki "sabah/öğlen/akşam" doğrudan eşleşir.
- Geçerlilik uygulama katmanında (`isValidMilking(milking, milkingsPerDay)`): 2 sağımda `noon` yeni kayıtta sunulmaz; mevcut kayıtlar geçerli kalır. Olay şeması ayarı bilmez (domain saf).
- Aynı gün + aynı `milking` için ikinci kayıt ilkini `replacesEventId` ile iptal eder (Faz 04 kayıt akışı).
- Sıra `morning < noon < evening` (`compareMilkings`); `day` karşılaştırılamaz. Delta KPI'ları aynı seansı karşılaştırır (Faz 06).
- Veri henüz yazılmadığı için eski `session` alanı için geçiş yoktur; alan `.strict()` ile reddedilir.

## K022 — Functions servis hesabı rolleri
Tarih: 2026-12-17 / Durum: kabul
- Fonksiyonlar varsayılan compute hesabıyla (`<PROJE_NO>-compute@developer.gserviceaccount.com`) çalışır. Org politikası bu hesaba Editor vermediği için gereken roller elle verilir: `roles/datastore.user` (Firestore yazma; yoksa `7 PERMISSION_DENIED`), `roles/firebaseauth.admin` (custom claims; yoksa `FirebaseAuthError`), `roles/eventarc.eventReceiver` (`onMemberWrite`).
- Rollerin kapsamı bilerek dar tutuldu (Editor yerine). Özel bir servis hesabına geçiş Faz 04 öncesi değerlendirilir. Adımlar `docs/DAGITIM.md` 4. bölümde.
- Şema/domain değişen her PR'da web ve functions birlikte dağıtılır; aksi halde canlı web yeni alanı gönderir, eski fonksiyon `INVALID_ARGUMENT` ile reddeder.

## K023 — Gemini (Vertex) bölgesi ve model
Tarih: 2026-12-17 / Durum: kabul (spike); üretim bölgesi Faz 06 öncesi yeniden onaylanır
- 2026-12-17'de `aala-1a8bb` projesinde `europe-west1`'de denenen hiçbir Gemini modeli yoktu (`gemini-3.8/3.5/2.5-flash`, `3.1-flash-lite`: 404). `europe-west3` (Frankfurt) yalnızca `gemini-3.5-flash`'i sundu; `global` uç noktası `3.8-flash` dahil çalıştı.
- Karar: AI çağrıları `europe-west3` + `gemini-3.5-flash` ile yapılır. Firestore/Functions `europe-west1`'de kalır (K003). Bölge eşleşmesi gerekmez: model çağrısı Firestore üzerinden geçmez, istemci/Functions'tan Vertex'e gider; çıktı onay kartından sonra yazılır. Belçika–Frankfurt gecikme farkı model süresinin (medyan ~4,5 sn) yanında ihmal edilebilir; veri hacmi (kısa metin, birkaç yüz KB ses) nedeniyle bölgeler arası çıkış maliyeti ihmal edilebilir (ayrıca ölçülmedi).
- `global` uç noktası veri konumu garantisi vermez; üretimde kullanılmaz (K011: aydınlatma metni). Model ve bölge koda gömülmez: `AI_MODEL`, `AI_LOCATION`, `AI_PROJECT` ortam değişkenleri / `config/`; sağlayıcı `AiProvider` arkasında (K002).
- Model–bölge uygunluğu zamanla değişir; `europe-west1`'de model sunulursa yeniden değerlendirilir (aynı bölgede kalmanın tek getirisi sadelik).
- Fiyat (2026-12-17 Vertex sayfası): Flash sınıfı 1M girdi/çıktı token'ı tanıtım döneminde 0,75/3,75 $, 2027-01-01'den 1,50/7,50 $ (3.5 Flash için sayfada 1,50 $ girdi görünüyor; doğrulanmadı). Eval koşusu (37 ifade × 2 tur, ~138 bin girdi token'ı) ~0,2–0,3 $.
- Sınırlar: Claude API ses girdisi almaz; ses doğruluğu için ses alan model (Gemini) şarttır (K002). Çağrı gecikmesi: p50 ~4,5 sn, en yavaş 115 sn görüldü; Faz 06'da kullanıcı bekleme süresi ve zaman aşımı ölçülmeli.

## K024 — Kural motoru (Faz 03)
Tarih: 2026-12-25 / Durum: kabul
- `deriveAnimal` ham olayları değil kompakt zaman çizgisini (`RecentEvent[]`) alır; ham olaylar `toRecentEvents` ile çevrilir (iptaller burada atılır). Böylece hayvan dokümanındaki `recent` ile aynı yol çevrimdışı çalışır (K007). `RecentEvent`'e arınma tarihleri, ağırlık ve `colostrum_given` eklendi; kimliğe `priorLactations`.
- `recent` 20 olayla sınırlıdır: Faz 04 kırpma sırasında düşen `calving` olaylarını `priorLactations`'a eklemeli, yoksa laktasyon sayısı küçülür.
- Planlı görevler (kuruya ayırma, hazırlık vb.) gebelik onayından itibaren üretilir; uyarılar yalnızca günü gelince. Faz 04: yalnızca yakın tarihli görevlerin yazılması değerlendirilecek.
- `diffTasks` aynı kapsamdaki (tek hayvan/ekipman) görevlerle çağrılır ve `create/update/close/unchanged` döner. Kullanıcının kapattığı görev geri gelmez; bu anahtarlar kapalı görevlerden ya da `suppressedKeys` ile verilir. Saklama yeri Faz 04'te (öneri: hayvan dokümanı, ek okuma olmasın).
- Kural sabitleri ayara taşındı (`heatWindowDays`, `dryOffWindowDays`, `calvingPrepDays`, `calvingOverdueDays`, `heiferStageMonths`, `bullStageMonths`, `repeatBreedingCount`, `pregnancyRecheckDays`, `newbornCareDays`, `calfRegistrationDays`).
- Ürün sahibi kararı (2026-12-25): grubu `closeUpGroups` içinde olan hayvana "yakın kuru gruba al" görevi çıkmaz (grup serbest metin; eşleşme büyük/küçük harf ve aksan duyarsız; grup güncellenmezse sonraki gebelikte de atlanır). Eski uyarılar kullanıcı kapatana kadar açık kalır. Doğum hazırlığı 7 ve 1 gün kala iki kez hatırlatılır.
- Kapsam dışı: R-HEALTH-02 (onaylı protokol şeması yok, Faz 14), R-EQ-02 (Faz 11), `deriveLeases` (Faz 13).
- TODO(uzman): yavru atma sonrası durum (şimdilik `open_problem`), belirsiz muayene yeniden kontrol süresi (7 gün), yenidoğan bakım penceresi (1 gün), buzağı yasal bildirim süresi (varsayılan yok), tekrarlayan tohumlamada `open_problem`.

## K025 — Veri katmanı (Faz 04)
Tarih: 2026-12-25 / Durum: kabul (K005 sürüm kuralının ve K006 gece işinin yerine geçer)
- **Yazma planı saf:** `planRecord` / `planMaintenance` / `planTaskAction` (`packages/domain/src/record`) Firestore'suz işlem listesi üretir; web `applyOps` bunu tek `writeBatch` yapar.
- **Haritalar:** özet (`schema: 2`) `animals` ve `tasks`, hayvan dokümanı `recent` ve `tasks` kimlikle anahtarlı haritadır. Çevrimdışı iki cihaz aynı dokümana anahtar bazında yazar. `counts`, `aliasIndex`, `next` okuma anında (`viewSummary`).
- **Sürüm:** `version` `increment(1)` ile yazılır, kural tam +1 ister. Sunucu artışı uyguladığı için eski önbellekli yazma reddedilmez (K005'teki `≥` kuralı bunu reddederdi).
- **Buzağı:** işçi/vet buzağıyı yalnızca aynı batch'teki yeni `calving` olayıyla oluşturabilir (`createdByEventId`). `earTag`/`shortTag` isteğe bağlı.
- **Görevler:** yalnızca vadesi 30 gün içindekiler yazılır. Hayvandaki kopya sayesinde `diffTasks` ek okuma yapmaz; kullanıcının kapattığı anahtar koşul sürdükçe saklanır.
- **Zamanlanmış fonksiyon yok** (ürün sahibi: ek maliyet olasılığı istenmiyor; Cloud Scheduler hesap başına 3 işten sonra ücretli). Günün ilk açılışında istemci: aktif hayvanları okur, zamana bağlı görevleri üretir, özeti hayvan dokümanlarıyla uzlaştırır (olaylardan değil `recent`'ten), süresi dolan `rawInputs`'u (`expiresAt`) siler. Bedel: kimse açmazsa o gün görev güncellenmez; Faz 09 bildirimlerinde yeniden bakılacak.
- **Bilinen sınırlar:** hayvan yerel önbellekte yoksa yalnızca olay ve zaman çizgisi yazılır, durum sonraki bakımda (en geç ertesi gün) hesaplanır. Bakım her cihazda günde bir N okuma yapar; 300 başta bütçeye yeniden bakılmalı. İki çevrimdışı cihaz aynı hayvanı değiştirirse türetilmiş alanlarda son yazan kazanır, bakım düzeltir.

## K026 — Ana ekran (Faz 05)
Tarih: 2026-12-25 / Durum: kabul
- **"Yapıldı" eşlemesi** (`completionFor`, ürün sahibi onayı): kuruya ayır, yakın kuru grup, ağız sütü, sütten kesme → ön-doldurulmuş tek kayıt; gebelik muayenesi → sonuç seçimi; kızgınlık takipleri → "görüldü" ya da yalnızca kapat; doğum kaydı yok → dişi/erkek buzağı seçimi; diğerleri kayıtsız kapanır. Kayıt ve görev kapatma tek batch'tir.
- Kayıt koşulu görevi zaten kaldırıyorsa görev `rule_resolved` ile kapanır (kayıt geri alınınca görev geri gelir); aksi halde `user`.
- Her kayıt (form dahil) onay kartından geçer. Erkeğe dişi kaydı ve gelecek tarih engellenir; gebeye tohumlama/kızgınlık yalnızca uyarır.
- **Elle hayvan ekleme** eklendi (Faz 07'deki küpe fotoğrafı gelene kadar tek yol): son doğum, tohumlama ve gebelik tarihi gerçek olay olarak yazılır. Gebelik için tohumlama tarihi zorunlu.
- Özet, oturum boyunca tek dinleyiciyle okunur (`SummaryProvider`); hayvan listesi ek okuma yapmaz, hayvan kartı yalnızca son 10 olayı sorgular.
- Ses gelene kadar mikrofon elle kayıt formunu açar.
- Kızıl tarih bloğu en fazla iki kartta (önce uyarılar); diğer gecikenler "Gecikmiş" yazısıyla.

## K027 — Sesli giriş (Faz 06)
Tarih: 2026-12-25 / Durum: kabul (ürün sahibi planı onayladı; K002'deki "ilk uygulama Firebase AI Logic" maddesinin yerine geçer)
- **Model sunucudan çağrılır:** `interpretVoice` callable (europe-west1) → Vertex `europe-west3`, `gemini-3.5-flash` (`config/ai.json`). Gerekçe: aynı yol eval'de denendi; tenant başına günlük sınır sunucuda tutulur; App Check zorunlu kurulum gerektirmez. `AiProvider` arayüzü değişmedi. CLAUDE.md'deki "varsayılan uygulama Firebase AI Logic" satırı güncellenmeli.
- **Sınır:** tenant başına günde 100 çağrı (`usage/{gün}.voiceCalls`); `usage`'ı yalnızca sunucu yazar.
- **Model yalnızca öneri döner.** `toActions` / `applyCorrection` (saf) taslağa çevirir; her yazma onay kartından geçer. Belirsiz ya da benzer ad kendiliğinden eşlenmez, sorulur.
- **Ses saklanmaz.** Çevrimdışıyken IndexedDB'de bekler, kart onaylanınca ya da reddedilince silinir; 7 günden eskisi sorulur. İz `rawInputs`'ta (transkript, araç çağrıları, sonuç, değişen alanlar; 90 gün).
- **Sonraya:** rapor (Faz 10), danışman (Faz 14), ekipman/stok/tarla kayıtlarının sesle girişi.
- **App Check işlevde henüz zorunlu değil** (diğer callable'lar gibi). Giriş + üyelik + günlük sınır var; pilot dışına açılmadan önce eklenmeli.


## K028 — Yinelenen yazmanın reddi (K025 eki)
Tarih: 2026-12-26 / Durum: kabul (ürün sahibi planı onayladı)
- **Sorun:** sunucu batch'i uyguladıktan sonra onay kaybolursa SDK aynı batch'i yeniden gönderir (yazma akışı sürdürülmez). Olay içeren kopyayı `events` kuralı reddeder; veri doğru olduğu halde "kaydedilemedi" çıkar ve kullanıcı kaydı ikinci kez girebilir.
- **Çözüm:** `permission-denied` gelince `commitMarker` ile seçilen olay dokümanı sunucudan okunur: yeni olay varsa ya da iptal alanları bizimkiyse başarı; değilse ilk hata. Bağlantı yoksa 1→30 sn aralıkla yeniden denenir, uyarı gösterilmez.
- **Kurallar gevşetilmedi:** kopyayı reddetmeleri `stats` artışlarının iki kez uygulanmasını önler. Olaysız batch'ler (erteleme vb.) iki kez uygulanır; `version` dışında aynı sonucu verir.
- **Sınır:** uygulama onaydan önce kapanırsa kopyanın reddi (gerçek retler gibi) kimseye gösterilmez.

## K029 — Fotoğraf girişi (Faz 07)
Tarih: 2026-12-26 / Durum: kabul (ürün sahibi planı onayladı)
- **Ayrı yol:** `interpretPhoto` callable, ayrı araç şemaları ve talimat (`prompts/photo.tr.md`); ses araçları ve talimatı değişmedi. Günlük sınır tenant başına 100 fotoğraf (`usage.photoCalls`).
- **Sağlık fotoğrafında teşhis yapısal olarak yok:** `health_photo` aracının hiçbir alanı yoktur; fazladan dönen alan atılır. Fotoğraf yalnızca onaylanan yeni `note` kaydına eklenir (`events.photos`). Var olan kayda sonradan ekleme yok (kural yalnızca iptal alanlarını değiştirir).
- **Küpe:** model yalnızca okur; biçim ve yineleme denetimi kodda (`checkEarTag`, `toBulkAnimals`). Özet son 4 haneyi tuttuğu için eşleşen hayvanların dokümanı okunur.
- **Toplu kurulum:** doğum tarihi uydurulmaz. Sağmal/kuru → `priorLactations: 1` (en az bir; gerçek sayı bilinmiyor, KPI'larda dikkat), kuru → yeni `priorDry` alanı. Buzağıda doğum tarihi zorunlu.
- **Fatura ve plaka:** yalnızca `drafts/{id}` (fatura owner/manager). `transactions`/`equipment` Faz 12/11'de.
- **Saklama:** yalnızca sağlık fotoğrafı Storage'a gider (≤ 500 KB). Toplu kurulum ve çevrimdışı fotoğraflar onaylanana ya da silinene kadar telefonda (IndexedDB) durur. İz `rawInputs`'ta (`kind: photo`, 90 gün).
- **Ek (çevrimdışı tek fotoğraf):** ana ekrandan çevrimdışı çekilen fotoğraf kuyrukta `single` işaretlidir; küpe diye okunmaz, bağlantı gelince kullanıcı "fotoğraf bekliyor"a dokununca türü tanınarak okunur. Onay ya da vazgeçmeyle silinir; model yanıt vermezse durur.

## K030 — Sağım oturumu birleştirme (Faz 08, K021 eki)
Tarih: 2026-12-26 / Durum: kabul (ürün sahibi planı onayladı)
- Aynı gün ve sağımın ikinci kaydı öncekinin üstüne **birleştirilir**: yeni söylenen değer geçerli, söylenmeyenler korunur; eski olay `replacesEventId` ile iptal edilir. Değişiklik yoksa yeniden yazılmaz. (`milking` boşsa `day` sayılır.)
- Erkek hayvanın ölçümü kaydedilmez; sağmal görünmeyen dişi uyarıyla kaydedilir (evre gecikmiş olabilir).
- Arınma notu yalnızca **süt** arınma bitiş tarihinden (bitiş günü dahil) üretilir.
- **Onaylanmamış oturum telefonda durur** (IndexedDB): ses parçaları yorumlanınca, oturum kaydedilince ya da silinince kaldırılır. Parçalar sırayla işlenir.
- Sağım modunda model ad için soru sormaz (`MILKING_NOTES`): bilinmeyen ya da iki ineğe uyan ad olduğu gibi gelir, kullanıcı ekranda seçer. Canlı modelde 8 cümle × 2 tur doğrulandı. Sunucu ve ana ses talimatı değişmedi.
- Sınır: çevrimdışıyken o günün kaydı önbellekte yoksa birleştirilemez, ikinci bir olay oluşur.
- **Ek (tank toplamı):** birleştirme kayıt servisindedir, bu yüzden tüm giriş yollarında geçerlidir. Aynı partide aynı gün ve sağım için birden çok toplam varsa hiçbiri değiştirilmez. Geri alma, yerine geçilmiş toplamı yeni olay olarak geri yazar.
- **Ek (inek ölçümü):** `milk_session` de kayıt servisinde birleşir (`mergeMilkDrafts`); geri alma aynı yolla eski oturumu geri yazar. 
- **Ek (vardiya, ürün sahibi 2026-12-26):** inek ölçümü sağım bazında saklanır; söylenmeyen sağım kayıt anından deterministik yazılır (`assignMilking`), başka güne aitse kullanıcı seçer. Tank kantarı günde bir okunur ve tank her gün boşalır: `herd_milk_total` sağım taşımaz, gün başına tektir.

## K031 — Süt ölçeri kg okur, kayıt litreye çevrilir
Tarih: 2026-12-26 / Durum: kabul (ürün sahibi)
- Ürün sahibi: mekanik ölçer kg okur ve yaklaşık %3 **fazla** gösterir. `litre = kg × (1 − 0,03) / 1,030`, 2 haneye yuvarlanır. Deterministik (`packages/domain/src/milk/meter.ts`).
- Her ölçümde `kg`, `liters`, `overReadPct`, `densityKgPerL` saklanır; katsayı değişirse eski kayıt açıklanabilir. Katsayılar tenant ayarıdır (`meterOverReadPct`, `milkDensityKgPerL`).
- Yalnızca `profile.milkMeasurement = mechanical_meter` olan işletmede. Elektronik ölçerin birimi sorulmadı: TODO(uzman).
- Dönüşüm kaydetmeden hemen önce yapılır; yapay zekâ birim çevirmez. Tank kantarı litredir, dönüştürülmez.

## K032 — Parametre ekranı ve fiyat geçmişi
Tarih: 2026-12-26 / Durum: kabul (ürün sahibi planı onayladı)
- Parametreler mevcut `tenant.settings` alanlarıdır; aralıklar `SETTING_RANGES` ile aynıdır. Sağım saatleri burada yoktur (profil cevaplarından yazılır).
- Fiyatlar `tenants/{t}/prices/{id}`: `kind`, `item?`, `unit`, `unitPrice` (TL), `validFrom`. Güncellenmez ve silinmez; yalnızca `voidedAt` ile iptal. Okuma `finance.read`, yazma `finance.write`.
- Bir günün fiyatı: iptal edilmemiş, o güne kadar başlamış en son kayıt (`priceOn`). Faz 12 `transactions` ve yem hesapları bunu okuyacak.

## K033 — Bildirimler
Tarih: 2026-12-26 / Durum: kabul (ürün sahibi planı onayladı)
- K025'teki "zamanlanmış fonksiyon yok" kararı yalnızca bildirim için değişti: tek Cloud Scheduler işi (30 dakikada bir). Faturalama hesabında başka iş yoktu (ücretsiz 3). Günlük bakım yine istemcide; bildirim yalnızca özete yazılmış görevleri görür (30 günlük ufuk).
- Tercih kullanıcıya bağlı: `users/{uid}.push.slot` + `devices`. Cihaz anahtarları üyelerin okuduğu özete konmaz; bu yüzden 100 işletmede tarama ≈200 okuma (faz ölçütü 100 idi).
- İleti yalnızca veri taşır; `push-sw.js` gösterir. Görev adları `apps/web/src/i18n/tr.ts`'den functions paketine gömülür.
- Sıra: doğum kaydı gecikmesi, uyarılar, sonra en yeni vadeli işler. Veteriner yalnızca üreme ve buzağı işleri; danışman almaz.
- Ertelendi: arıza için anında bildirim (Faz 11), sessiz saatler (tek bildirim kullanıcının seçtiği saatte).


## K034 — Raporlar ve KPI
Tarih: 2026-12-27 / Durum: kabul (ürün sahibi planı onayladı)
- Katalog ve seçiciler `packages/reports` (React'siz); bileşenler `apps/web/src/reports`. `show_report` açıklaması katalogdan üretilir; model yalnızca kimlik ve sözlü aralık seçer, tarihleri istemci hesaplar.
- KPI'lar rapor açılınca olaylardan hesaplanır ve `summary.kpi` içine günde bir yazılır; aynı gün yeniden okuma yapılmaz, "Yeniden hesapla" düğmesi vardır. Yalnızca önbellekten hesaplanan değer saklanmaz.
- Gebe kalınan tohumlama: pozitif muayeneden önceki son tohumlama. Sonucu belli olmayan tohumlama gebe kalma oranına girmez. n < 5 gri gösterilir.
- Sürü süt eğilimi aylık sayaçlardan okunur; kurallar gereği yalnızca sahip ve yönetici görür.
- Referans aralıkları docs/06'dan, yalnızca bilgi amaçlı. TODO(uzman): onay; "uygun dönem" tanımı.

## K035 — Ekipman bakımı
Tarih: 2026-12-27 / Durum: kabul (ürün sahibi planı onayladı)
- Ekipman dokümanı hayvanlardaki gibi `recent` ve `tasks` haritaları taşır: kayıt sırasında olay sorgusu yoktur, çevrimdışı yazmalar birleşir.
- Ekipman görevleri 30 günlük ufka bağlı değildir ve günlük bakımda ekipman okunmaz; görevler yalnızca kayıt ve plan değişikliğinde hesaplanır.
- R-EQ-02: günlük kullanım, son okumadan önceki 90 gün içindeki ilk okumayla hesaplanır; veri yetmiyorsa görev üretilmez. Görev "tahmini" yazar.
- Ekipman görevinde "Yapıldı" bakım kaydı yazar (arıza görevinde onarım). Döngü anahtarı bakım kaydının kimliğini taşır.
- Bakım aralıkları için hazır sayı yok; yalnızca bakım adı önerilir. TODO(uzman): üretici kılavuzları.
- Yetki: ekipman ve plan sahip/yönetici; işçi yalnızca `recent`, `tasks`, `hourMeter`; veteriner yalnızca `tasks`.
- Sesle: model makine ve bakım adını serbest metin verir (`equipmentRef`, `planRef`), istemci eşler; belirsizse sorar. Ekipman listesi sese gönderilmez, yalnızca ekipman kaydı çıktığında okunur (planlanan özet alanı yerine: şema değişikliği gerekmedi).
- Ertelendi: bakım maliyeti (Faz 12), arıza için anında bildirim, fotoğraftaki plaka taslağından ekipman oluşturma, `contentLibrary` şablonları.

## K036 — Finans ve yem (Faz 12)
Tarih: 2026-12-27 / Durum: kabul (ürün sahibi planı onayladı)
- Gelir/gider `transactions`; değiştirilmez ve silinmez, iptal edilir. Aylık toplam `financeStats/{YYYY-MM}` aynı batch'te artırılır (finans okuma yetkisi olmayanlar göremez; `stats`'ı çalışan da yazdığı için ayrı tutuldu).
- Yem alımı tek batch: işlem + özet + `feed_purchase` olayı (tutarsız) + yem stoğu + TL/kg fiyat (`prices`). İptal hepsini geri alır.
- `feedItems` fiyat tutmaz (çalışan da okur). Tüketim grup başına günlük toplam kg, geçerlilik tarihiyle; stok = son sayım + alımlar − sonraki günlerin tüketimi, saklanmaz.
- Süt maliyeti: günlük tüketim × o günkü fiyat / tank litresi; yalnızca tank kaydı olan günler. Ana değer sağmal grubunun yemi, tüm sürü ayrıca gösterilir. Fiyat eksikse sayı gösterilmez. IOFC ve inek başı değerde bugünkü sağmal sayısı kullanılır.
- Finans KPI'ları özete yazılmaz (özeti tüm üyeler okur); rapor açılınca hesaplanır.
- Fatura fotoğrafı artık `drafts`'a değil, onay kartından doğrudan gidere yazılır. Sesle gider `record_transaction`; yalnızca sahip ve yönetici.
- `herd_milk_trend` raporu artık yalnızca sahip ve yöneticiye listelenir (kurallarla uyum).
- Ertelendi: buzağı kartında yapay zekâ açıklaması (yeni sunucu işlevi ve çağrı ücreti), düve yetiştirme maliyeti.

## K037 — Bitkisel üretim (Faz 13)
Tarih: 2026-12-27 / Durum: kabul (ürün sahibi planı onayladı)
- Harita: Leaflet + Esri World Imagery (ArcGIS Location Platform, `VITE_ESRI_API_KEY`); anahtar yoksa OpenStreetMap sokak haritası. TKGM servislerine bağlanılmaz (koşullar izinsiz erişimi yasaklıyor); kullanıcı indirdiği KML/GeoJSON'u yükleyebilir. Karolar çevrimdışı saklanmaz.
- Sınır `{lat,lng}[]` olarak tutulur (Firestore iç içe dizi saklamaz). Alan yaklaşık hesaplanır, kullanıcı tapu alanını yazabilir.
- Ürün takvimi şablonları genel kabuldür, **doğrulanmamıştır** (TODO(uzman)); sezona kopyalanır, düzenlenir; aynı ürünün sonraki sezonu düzenlenmiş takvimi alır. İlaç adı ve doz yoktur.
- Görevler: R-CROP-01 (sezon adımı), R-CROP-02 (bekleme süresi dolumu; docs/05'teki R-CROP-PHI), R-LEASE-01. Kira görevinde tutar ve mal sahibi yoktur (bütün üyeler görür). Uyarı süresi yalnızca kullanıcının girdiği değerdir.
- Maliyetin tek kaynağı `transactions` (`seasonId`); kira taksitleri parsele alan oranında paylaştırılır. Kg maliyeti sezon kapanınca hesaplanır ve yem fiyatı olarak yazılır; sonradan girilen gider fiyatı değiştirmez.
- Çalışan tarla işi kaydeder; tutar, kira ve rapor yalnızca finans yetkisindedir.
- Ertelendi: hava durumu, ÇKS içe aktarma, tenant'a özel şablon kütüphanesi.

