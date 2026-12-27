# İlerleme Günlüğü

Her oturum sonunda Claude Code bu dosyayı günceller (`/oturum-sonu`).

## Durum

| Faz | Durum | Not |
|---|---|---|
| 00 İskelet | ✅ | Telefonda "ana ekrana ekle" testi ve gerçek Firebase projeleri ürün sahibinde |
| 05a Tasarım sistemi | 🟨 | Kod bitti; ürün sahibi saha testi (güneş, eldiven) bekliyor |
| 02 Domain çekirdeği | ✅ | zod şemaları, olay modeli, özet, kimlik çözümü, fikstürler; 147 domain + 31 fikstür testi. Fikstür verisi UYDURMA (gerçek sürüyle değiştirilecek) |
| 01 Auth, tenant, onboarding | ✅ | Canlıda dağıtıldı ve duman testi geçti (2026-12-17). 01a ✅ (applyOnboarding); 01b ✅; 01c-1 ✅ (giriş, onboarding akışı, özet; E2E 37/37); 01c-2 ✅ (profil, davet, ekip, işletme değiştirici, logo; E2E 72/72) |
| Ses eval spike | 🟨 | Metin eval ✅ (K023: 37 ifade×2 tur %100, uydurma set). Sentetik-ses eval ✅ (araç %97,3 / hayvan %100 / tarih %96 / sayı %100). Gerçek kayıt eval ✅ (16 kayıt×2 tur %100, tek konuşmacı, okunmuş cümle). iOS Safari+PWA mikrofon ✅. Bekleyen: sahadan gerçek ifade seti (serbest konuşma, farklı kişiler), Android Chrome |
| 03 Kural motoru | ✅ | `packages/domain/src/rules` (kapsam %99,9); görev listesi ürün sahibince gözden geçirildi (fikstür tarihleri uydurma, gerçek sürü verisiyle yeniden bakılacak) |
| 04 Veri katmanı | ✅ | K025; emülatörde çevrimdışı birleşme ve günlük bütçe testi (80 okuma / 42 yazma). Dağıtıldı (2026-12-25) |
| 05 Ana ekran | 🟨 | Kod bitti, E2E 83/83 (K026); ürün sahibinin canlıda ve sahada denemesi bekliyor |
| 06 Ses girişi | ✅ | Kod bitti, E2E 88/88 (K027); canlıda (PR 16) ve ürün sahibinin ilk denemesi başarılı. Telefonda uçak modu denemesi geçti; sahada kullanım geri bildirimi beklenecek |
| 07 Fotoğraf girişi | 🟨 | Dağıtıldı ve yayında (PR 20), E2E 94/94 (K029). Bekleyen: telefonda deneme, gerçek fotoğraflarla `eval:photo`, 20 hayvan / 10 dk saha testi |
| 08 Sağım modu | 🟨 | Düğmeyle konuşan sağım ekranı, onay listesi, çevrimdışı kuyruk ve tank girişi bitti (K030). Bekleyen: ahır dinleme denemesi ve elsiz dinleme (4. adım), sahada 8 ineklik oturum |
| 09 Bildirimler | 🟨 | Kod bitti ve dağıtıldı (PR 27, K033). Bekleyen: iPhone ve Android'de gerçek bildirim denemesi |
| 10 Raporlar ve KPI | 🟨 | 9 rapor, KPI ekranları ve sesle rapor açma kodu bitti (K034). Metin eval ✅ 67/67 (cümleler uydurma). Dağıtıldı ve yayında (PR 28); sesle rapor açma ürün sahibince denendi, açıldı. Bekleyen: gerçek ifadeler, sahada kullanım |
| 11 Ekipman bakımı | 🟨 | Kod bitti (K035), E2E 128/128. PR 29 birleştirildi ve dağıtıldı. Bekleyen: telefonda deneme, gerçek makinelerin planları, sesli ifade eval'i |
| 12 Finans ve yem | 🟨 | Kod bitti (K036), E2E 133/133. PR 30 birleştirildi ve dağıtıldı. Bekleyen: son 3 ayın TMR faturalarıyla elle hesap karşılaştırması, sesle gider eval'i |
| 13 Bitkisel üretim | 🟨 | Kod bitti (K037), E2E 143/143. PR 31 birleştirildi ve dağıtıldı; Esri anahtarı canlıda. Bekleyen: uydu görüntüsünün ve tarla kaydının canlıda denenmesi, pilot işletmenin bir sezonluk kaydı, şablonların uzman doğrulaması, sesli ifade eval'i |
| 14 Danışman ve protokoller | ⬜ | |

## Oturum kayıtları

### 2026-12-27 — Faz 13 bitkisel üretim (K037)
- Yapılan: `/tarla` (uydu/sokak haritası, GPS ve dosyadan sınır), kira ve ödeme, sezon ve düzenlenebilir takvim, tarla işi (elle ve sesle), bekleme süresi uyarısı, hasat → yem stoğu, sezon kapatma ve kg maliyeti, tarla maliyeti raporu; modül kapalıyken gizli.
- Testler: tip, lint, birim, kurallar 163, E2E 143/143 (`docs/screenshots/13`).
- Firestore: tarla ekranı parsel + sezon + parselin olayları (≤200) + görevleri + kira + yem; tarla kaydı 2–3 yazma (giderle 4–5); rapor en çok 8 sezon için olay ve gider okur.
- Açık: canlı eval çalıştırılmadı (`record_field_event`, `tarla-set.json` uydurma); Esri anahtarı yok, canlıda sokak haritası görünür; harita karoları testte taklit edildi, gerçek görüntü denenmedi.
- Sırada: PR, birleştirme, `firebase deploy --only functions` (kurallar değişmedi), Vercel'e `VITE_ESRI_API_KEY`.
- PR 31 birleştirildi, işlevler dağıtıldı (2026-12-27; kurallar değişmedi). Esri hesabı açıldı, kısıtlı anahtar Vercel'e eklenip web yeniden dağıtıldı (2026-12-28); canlı derleme Esri karolarını kullanıyor. Sırada: canlıda harita ve sesle tarla kaydı denemesi.

### 2026-12-27 — Faz 12 finans ve yem (K036)
- Yapılan: `/finans` (gelir/gider, iptal, CSV), `/yem` (kalem, tüketim, sayım, stok), fatura fotoğrafı ve sesle gider onay kartı, süt maliyeti / gelir-gider / erkek buzağı raporları, kurallar, 8 uydurma örnek cümle (`finans-set.json`).
- Testler: tip, lint, birim, kurallar 162, E2E 133/133 (`docs/screenshots/12`).
- Firestore: gider 2 yazma (sesle 3); yem faturası 5–6 yazma; finans ekranı 1 + en çok 30 okuma ve yem listesi; maliyet raporu yem + en çok 100 fiyat + dönem gün sayısı kadar tank kaydı.
- Günlük tüketime başlangıç tarihi eklendi (geçmiş aylar hesaplanabilsin). İlk faturadan önceki günler için Ayarlar > Fiyatlar'dan eski tarihli yem fiyatı girmek gerekir.
- Açık: canlı eval çalıştırılmadı (yeni araç ve sistem talimatı satırı; diğer ifadeler de yeniden ölçülmeli); kabul ölçütü gerçek faturalarla denenmedi. Eski fatura taslakları `drafts`'ta kaldı, gidere dönüştürülmedi.
- PR 30 birleştirildi; işlevler ve Firestore kuralları dağıtıldı (2026-12-27). Sırada: canlıda deneme ve gerçek faturalarla karşılaştırma.

### 2026-12-27 — Faz 11 ekipman bakımı (K035)
- Yapılan: R-EQ-02 saat tahmini, ekipman kayıt planlayıcısı, `/ekipman` ekranları, görevlerden "Yapıldı" ile bakım kaydı, sesle bakım/arıza/saat (onay kartıyla), kural sıkılaştırma, 10 uydurma örnek cümle (`ekipman-set.json`).
- Testler: tip, lint, birim 685, kurallar 158, E2E 128/128 (`docs/screenshots/11`).
- Firestore: bakım kaydı 1–2 okuma ve 4–6 yazma; ekipman ekranı 3–5 okuma.
- Açık: canlı eval çalıştırılmadı (`equipmentRef` puanlaması yeni); ürün sahibinin sağım ünitesi, süt tankı ve karma makinesi planları girilmedi; TODO(uzman) bakım aralıkları.
- PR 29 birleştirildi; işlevler ve Firestore kuralları dağıtıldı (2026-12-27). Sırada: telefonda deneme.

### 2026-12-27 — Faz 10 raporlar ve KPI (K034)
- Yapılan: `packages/domain/src/kpi` (üreme ve süt), `packages/reports` kataloğu, `/raporlar` ekranları, Recharts grafikleri (ayrı parça), `show_report` sesle rapor açma, 20 uydurma örnek cümle.
- Testler: tip, lint, birim, E2E 123/123 (`docs/screenshots/10`).
- Canlı metin eval'i: 67 ifade × 1 tur; araç, hayvan, tarih, sayı %100 (rapor hayvanı ve dönemi dahil; rapor cümleleri uydurma).
- PR 28 birleştirildi ve işlevler dağıtıldı (2026-12-27); sesle rapor açma telefonda çalıştı.
- Ertelendi: yem maliyeti, IOFC, gider dağılımı (Faz 12); ekipman raporu (Faz 11); danışman yorum kutusu; düzenlenebilir masaüstü ızgarası; aylık sayaçların geriye dönük hesabı; 305 gün tahmini; kızgınlık tespit ve 21 günlük gebelik oranı (TODO(uzman)).

### 2026-12-26 — Faz 09 bildirimler (K033)
- Yapılan: `planDigest` (domain), `sendDigests` zamanlanmış işlevi, Ayarlar > Bildirimler, `push-sw.js`, `users/{uid}.push` kuralı. Aura Çiftliği ve Deneme'ye 23 hayvanlık gerçek liste aktarıldı.
- Testler: birim 641, kurallar 155, E2E 118/118. Gerçek bildirim hiçbir cihazda denenmedi; ayar ekranının "açık" hali de görülmedi (emulator'da anahtar yok).
- Sırada: Firebase konsolunda Web Push sertifikası, `VITE_FIREBASE_VAPID_KEY` Vercel'e, `firebase deploy --only functions,firestore:rules` (Cloud Scheduler API açılır), telefonda deneme.
- Firestore: saati gelen kullanıcı başına 2 okuma + 1 yazma; boş çalışmalar günde en çok 48 okuma.

### 2026-12-26 — Parametre ve fiyat ekranları (K032)
- Yapılan: Ayarlar > Parametreler (ölçer payı, yoğunluk, sütten kesme, ağız sütü, düve yaşı, üreme günleri; yalnızca sahip; kayıttan sonra açık görevler yeniden hesaplanır). Ayarlar > Fiyatlar (süt satış ve yem alış fiyatları, geçerlilik tarihiyle; silinmez, iptal edilir; işçi ve veteriner göremez).
- Testler: birim 593, kurallar 153, E2E 117/117 (`docs/screenshots/08/mobil-10..12`).
- `firestore.rules` (yeni `prices`) 2026-12-26'da dağıtıldı; PR 26 birleştirildi.
- Firestore: parametre ekranı 1 okuma; kayıtta 1 yazma + görev yenileme (aktif hayvan sayısı kadar okuma). Fiyat ekranı en çok 40 okuma; kayıt ve iptal 1 yazma.
- Açık: fiyatlar henüz hiçbir hesapta kullanılmıyor (Faz 12). Biyolojik varsayılanlar veteriner onayı bekliyor (TODO(uzman)).

### 2026-12-26 — Mekanik ölçer: kg okuma, litre kayıt (K031)
- PR 25 (sağım bazında süt, günde tek tank kaydı) birleştirildi ve yayında.
- Yapılan: mekanik ölçerli işletmede inek ölçümünde söylenen sayı kg sayılır; okunan kg ve hesaplanan litre birlikte saklanır ve ekranda "14 kg → 13,18 L" görünür. Tank litredir.
- Testler: birim, E2E 113/113, metin eval'i (sağım notu değiştiği için yeniden).
- Açık: ana ekrandan yalnızca "Gül on iki kilogram" denirse canlı model bunu tartım sanıyor (2/2); kartta "Tartıldı" görünür, onaylanmamalı. "süt" ya da sağım söylenirse ya da Sağım ekranında doğru. Daha önceki süt kayıtlarında kg yok, değiştirilmedi.

### 2026-12-26 — Tank toplamı çift sayılmıyor (K030 eki)
- PR 24 birleştirildi ve yayında.
- Yapılan: aynı gün ve sağımın tank toplamı hangi yoldan girilirse girilsin (ana ekran sesi, tank girişi) öncekinin yerine geçer; onay kartı bunu söyler; "Geri al" eski değeri yeni kayıt olarak geri yazar. E2E 108/108.
- Firestore: tank toplamı kaydında o günün olayları iki kez okunur (kart ve kayıt; en çok 50'şer). Diğer kayıtlarda ek okuma yok.
- Aynı dalda ek: ana ekran mikrofonundan söylenen inek bazlı süt ölçümü de aynı gün ve sağımın kaydına eklenir. E2E 110/110.
- Ürün sahibinin kararı: inek sütü her sağım için ayrı kayıt, tank günde bir kez. Sağım söylenmezse kayıt saatinden yazılır ve onay kartında görünür; geçmiş güne ait ölçümde seçilmeden onaylanamaz. Tank girişinden sağım seçimi kalktı. Canlı modelde 7 cümle ×2: söylenen sağım doğru, söylenmeyen boş.

### 2026-12-26 — Faz 08 sağım modu (K030), elsiz dinleme hariç
- Yapılan: ahır dinleme deneme sayfası (PR 23); sağım oturumu birleştirme; `/sagim` ekranı (düğmeyle konuşma, biriken liste, hayvanı bulunamayan ölçüm için seçim); tek onay listesi; çevrimdışı ses kuyruğu; tank toplamı girişi; ana ekranda "Sağım" düğmesi (süt takibi açıksa). Ölçeri olmayan işletme yalnızca tank girişini görür.
- Giderildi: süt, tank, aşı, tırnak, kondisyon ve satın alma kayıtlarında onay kartında olay adı boştu.
- Testler: birim, E2E 106/106 (`docs/screenshots/08/`), metin eval'i 47/47 (10 yeni sağım cümlesi, uydurma).
- Firestore: oturum başına ~2–5 okuma, ~4–5 yazma; tank girişi ~1 okuma, ~3 yazma. Ana ekrandaki düğme özellik bayrağını önbellekten okur. Kurallar ve veri modeli değişmedi; yalnızca web.
- Öz-eleştiri: ana ekrandaki "Sağım" düğmesi görev listesinden bir satırlık yer alıyor.
- Açık: ana ekran mikrofonundan söylenen tank toplamı önceki kayıtla birleşmiyor (iki kez söylenirse iki kayıt olur); elsiz dinleme ve kulaklık düğmesi denenmedi.
- Sonraki adım: sağımda `/dev/sagim` denemesi, sonucuna göre 4. adım.

### 2026-12-26 — Düzeltme: çevrimdışı tek fotoğraf
- Hata (PR 20 ile yayında): ana ekrandan çevrimdışı çekilen her fotoğraf toplu kurulum kuyruğunda küpe olarak okunuyordu; işçi ve veteriner bu ekrana erişemediği için fotoğrafları işlenemiyordu.
- Düzeltme: K029 eki. E2E 97/97 (`docs/screenshots/07/mobil-9-*`). Yalnızca web; dağıtım gerekmez.
- Düzeltmeden önce kuyruğa girmiş tekli fotoğraf varsa toplu kurulum listesinde kalır.

### 2026-12-26 — Faz 07 fotoğraf girişi (K029)
- Yapılan: kamera düğmesi, istemcide küçültme, küpe / fatura / plaka / sağlık / defter akışları (hepsi onaydan geçer), toplu kurulum ekranı, fotoğraf kuyruğu.
- Testler: birim, kurallar 152 (Firestore + Storage), E2E 94/94 (taklit model; `docs/screenshots/07/`).
- Canlı model: fotoğraf araç şemaları kabul edildi (3 deneme çağrısı, uygulama ekran görüntüsüyle; 5–9 sn, ~1,5–2,2 bin girdi token). **Gerçek fotoğrafla doğruluk ölçülmedi.** Ses metin eval'i tekrar %100 (37/37).
- Firestore: toplu kurulumda hayvan başına ~3–4 yazma; kurulum günü 80 yazma hedefi aşılabilir (bir kerelik).
- Öz-eleştiri: toplu onay listesinde satırlar uzun (20 hayvanda çok kaydırma); 10 dk ölçütü sahada zorlanırsa satır sıkılaştırılmalı. "Küpeyi çek" düğmesi ekranın üstünde; tek elle kullanımda alta alınabilir.
- Eksik: iOS/Android'de kamera denenmedi; KVKK metnine fotoğrafların yurt dışında işlenmesi eklenmeli (K011).
- Dağıtım (aynı gün): functions (yeni `interpretPhoto`), Firestore kuralları/indeksleri ve Storage kuralları `aala-1a8bb`'ye; ardından PR 20 birleştirildi, web yayında. Girişsiz çağrı reddediliyor; giriş yapmış kullanıcıyla canlı fotoğraf çağrısı henüz denenmedi.
- Dağıtımda "yapı imajları temizlenemedi" uyarısı yine çıktı (depo ~148 MB, ücretsiz sınırın altında).
- Sonraki adım: telefonda küpe ve toplu kurulum denemesi, gerçek küpe/fatura/defter fotoğraflarıyla `eval:photo`.

### 2026-12-26 — Yanlış "kaydedilemedi" uyarısı (K028)
- Faz 06 notundaki bilinen risk giderildi: onayı kaybolan batch'in kopyası reddedilince sunucudan olay dokümanı doğrulanır. Kurallar değişmedi; ek okuma yalnızca ret durumunda (1).

### 2026-12-25 — Faz 06 sesli giriş (K027)
- Yapılan: büyük mikrofon → `interpretVoice` → onay kartı (duyulan cümle, ayrıntılar); belirsiz hayvan sorusu; sesle düzeltme, geri alma, görev kapatma, soru yanıtlama; çevrimdışı kuyruk; `rawInputs` izi; günlük sınır.
- Testler: birim testleri, kurallar 137, E2E 88/88 (sahte mikrofon ve emulator model taklidi; `docs/screenshots/06/`).
- Eval: metin 37 ifade ×1 tur ve gerçek kayıt 16 ×1 tur, tümü %100 (araç, hayvan, tarih, sayı); gecikme p50 ≈4 sn. Ana talimat v0'da kaldı. Açık kart/soru kuralları `prompts/interpret-followup.tr.md`'de ve yalnızca ekran notu varken eklenir: ana talimata eklendiklerinde iki gerçek kayıtta doğruluk düşmüştü (5'er tekrarla doğrulandı). Takip talimatı 3 metin örneğiyle denendi (hayvan düzeltme, tarih düzeltme, soru yanıtı).
- Firestore: sesli kayıt başına +1 yazma (`rawInputs`), sunucuda 1 okuma + 1 yazma (`usage`).
- **Giderildi (K028, 2026-12-26):** sunucu onayı gelmeden bağlantı koparsa SDK yazmayı yineliyor, kurallar kopyayı reddediyor ve yanlışlıkla "kaydedilemedi" uyarısı çıkabiliyordu (Faz 04’ten). Ret artık sunucudan doğrulanıyor; gerçek cihazda denenmedi.
- Eksik: App Check; düzeltme/soru ifadeleri eval setinde yok; Android Chrome ve iOS ayrı ayrı doğrulanmadı (denenen cihaz not edilmedi); KVKK metninde sesin yurt dışında işlenmesi uzman onayı bekliyor (K011).
- Sonraki adım: sahada kullanım; Faz 05'in açık kalan saha denemesi.
- **Canlı (2026-12-25):** `roles/aiplatform.user` verildi, işlevler ve Firestore kuralları/indeksleri dağıtıldı, PR 16 birleştirildi. Ürün sahibi canlıda sesli girişi denedi: çalıştı (cihaz ve tarayıcı not edilmedi). Ürün sahibi telefonda uçak modu → kayıt → bağlantı → onay kartı akışını da denedi: kart geldi. Faz 06 kabul ölçütleri tamam.

### 2026-12-25 — iPhone'da Google girişi (açık sorun)
- Sorun: ana ekrana eklenen uygulamada Google girişi "missing initial state" ile duruyordu.
- Yapılan: `/__/*` vekili (PR 15); Google Cloud OAuth istemcisine `https://aala-weld.vercel.app/__/auth/handler` eklendi; Vercel'de `VITE_FIREBASE_AUTH_DOMAIN=aala-weld.vercel.app` ("Config" tipinde yeniden eklendi) ve canlı yeniden dağıtıldı.
- Sonuç: ürün sahibi iPhone'da yine hata aldı (hata ekranı alınmadı; eski önbellek olasılığı dışlanmadı). Şimdilik bırakıldı.
- Seçenekler: ana ekran modunda `signInWithRedirect` (denenmedi); e-posta+şifre; Safari'den kullanmak.
- Hatırlatma: Google Cloud ücretsiz denemesi 2026-12-25'te 25 gün kalmış görünüyordu; Vercel 2FA için son tarih 2027-01-20.

### 2026-12-25 — Faz 05 ana ekran (K026)
- Yapılan: bugün listesi (gecikmiş → bugün → 7 gün), ertele, onay kartı ve "Yapıldı" akışı, geri al, elle kayıt, elle hayvan ekleme, hayvan kartı ve listesi, "Tüm ekranlar", masaüstü kabuğu. Tek işletmede işletme adı artık okunmuyor.
- Testler: domain, web birim testleri, kurallar, E2E 83/83 (herd-pilot sürüsü emulator'e bugüne kaydırılarak yazılır: `apps/web/src/dev/seedHerd.ts`, `scripts/e2e-home.mjs`). Ekran görüntüleri `docs/screenshots/05/`.
- Ölçülen: aynı gün yeniden açılışta iş verisinden sunucu okuması yalnızca özet (önbellekten gelirse 0) + `users/{uid}`. 20 baş elle ekleme ≈ 135 yazma (bir kerelik, günlük 80 hedefini o gün aşar).
- Öz-eleştiri: görev kartları ilk halinde çok yüksekti (telefonda 1,5 kart), sıkılaştırıldı. Büyük mikrofon ekranın alt üçte birini kaplıyor; sahada liste dar gelirse küçültme konuşulmalı.
- Eksik: kaydırarak erteleme yok (yalnızca düğme); mikrofon elle forma, kamera yerine "Hayvan ekle" düğmesi; kurulum kartlarında "Yapıldı" yalnızca kartı kapatır; hayvan düzenleme ekranı yok.
- Sonraki adım: canlıda deneme, sonra `/faz 06`.

### 2026-12-25 — Faz 04 veri katmanı (K025)
- Yapılan: saf yazma planı (kayıt, doğum, satış/ölüm, iptal/düzeltme, görev işlemleri, bakım), web `data/` katmanı (`createRecordService`, sayfalı sorgular, `useSummary`, günlük bakım), olay şekli / sürüm +1 / buzağı kuralları, indeksler, geliştirme modunda okuma/yazma sayacı, `onSnapshot` ESLint yasağı.
- Testler: domain 307, fikstür 52, web 115, functions 33 + 5 emülatör, ai 18, kural ve veri katmanı 136, E2E 73/73.
- 20 baş gün simülasyonu: 80 okuma, 42 yazma.
- Henüz hiçbir ekran `commitRecord` çağırmıyor (Faz 05/06).
- Dağıtım: web + functions + kurallar + indeksler **birlikte**. Zamanlanmış fonksiyon ve yeni API yok.

### 2026-12-25 — Faz 03 kural motoru (K024)
- Yapılan: `deriveAnimal` (R-REPRO-01..09, R-DRY-01..04, R-CALF-01..03, R-HEIFER-01..04, R-BULL-01, R-HEALTH-01), `deriveEquipment` (R-EQ-01, R-EQ-03), `diffTasks`, `toRecentEvents`; görev başlıkları `tr.ts` `task.*`; herd-pilot anlık görüntüsü (`tests/fixtures`).
- Testler: domain 284, fikstür 52, web 115 yeşil; `rules/` satır kapsamı %99,9.
- Arayüz ve Firestore değişikliği yok (0 okuma/yazma). Şema eki: `RecentEvent` alanları, `priorLactations`, yeni ayarlar, `maintenance_done.planId`. Birleşince web ve functions birlikte dağıtılmalı.
- Gözden geçirme: yakın kuru grubundaki hayvana gruba alma görevi kaldırıldı (`closeUpGroups`); eski uyarıların açık kalması ve çift doğum hazırlığı hatırlatması onaylandı.
- Açık: gerçek sürü verisiyle karşılaştırma; K024'teki `TODO(uzman)` maddeleri.
- Sonraki adım: functions dağıtımı, ardından `/faz 04`.

### 2026-12-25 — Gerçek kayıtlarla ses eval'i
- Sonuç (`pnpm eval:voice -- --real --runs 2`, gemini-3.5-flash, europe-west3): 16 kayıt (2,8–8,5 sn; 12 cümle + 4 gürültülü ortam tekrarı) × 2 tur: araç 32/32, hayvan 28/28, tarih 28/28, sayı 6/6. Transkript WER ort. %21,7, 16/32 birebir. Girdi 63k, çıktı 2,6k token, gecikme p50 4,6 sn, en yavaş 9,4 sn.
- "yavru attı" (abortion) ve "yavruladı" (calving) gerçek sesle iki turda da doğru ayrıldı (gürültülü tekrar dahil). Sentetik seste görülen karışıklık gerçek kayıtta tekrarlanmadı; bu, sorunun sentetik sesten geldiğini düşündürür ama kanıtlamaz (küçük örnek).
- Sınırlar: tek konuşmacı; cümleler listeden okundu (serbest, şiveli, yarım cümle yok); `herd-pilot` adları; her ifade tek kayıt; gürültü düzeyi ölçülmedi. Puanlayıcı hâlâ veteriner sınırını denetlemiyor. WER farklarının nedeni (rakam/yazı mı, yanlış duyma mı) incelenmedi.
- Sonraki adım: sahadan serbest ifadeler (farklı kişiler), sonra `/faz 03`.

### 2026-12-19 — Eval: gerçek kayıt modu (`--real`)
- Yapılan: `pnpm eval:voice -- --real` `tests/fixtures/utterances/gercek/` altındaki gerçek kayıtları (`gercek.local.json` + `.m4a/.webm/.ogg`) modele ses olarak verir; eksik dosyalar uyarıyla atlanır (kademeli kayıt). Klasör `.gitignore`'da (repo herkese açık, ses kişisel veri). README'ye biçim ve 16 okunacak cümle (12 normal + 4 gürültülü tekrar) yazıldı; beklenen çağrılar `herd-pilot` fikstür adlarıyla.
- Testler: yükleyici geçici bir kayıtla uçtan uca denendi (geçici dosya silindi); ai 18 yeşil, lint, typecheck temiz.
- Not: `calving`/`abortion` beklenenleri `TODO(uzman)` ile terim doğrulaması bekliyor.
- Sonraki adım: ürün sahibi 16 cümleyi okuyup `gercek/` içine koyar; `--real --runs 2` ve `--audio` sonuçları karşılaştırılır.

### 2026-12-19 — Mikrofon sayfası: kaydı indir/paylaş
- Yapılan: kayıt kartına "Kaydı indir veya paylaş" düğmesi: `navigator.share({ files })` varsa paylaşım menüsü (iOS/Android: Dosyalara kaydet, AirDrop, e-posta), yoksa `<a download>`. Dosya adı `kayit-YYYYMMDD-HHMMSS.m4a|webm|ogg` (`recorder.ts` `fileExtension`, `recordingFileName`, UTC). Amaç: ürün sahibinin gerçek ifade kayıtlarını eval'e vermesi. Kayıt yalnızca kullanıcı paylaşırsa cihazdan çıkar (KVKK: yalnızca kendi sesi, açık eylem); giriş metni buna göre düzeltildi.
- Testler: 2 yeni birim test (web 114); lint, typecheck temiz. Tarayıcıda iki yol da denendi (indirme: `kayit-….m4a`; paylaşım taklidiyle dosya adı/türü/boyutu doğru). Gerçek iPhone paylaşım menüsü henüz denenmedi (özellikle ana ekran uygulamasında).
- Sonraki adım: ürün sahibi 10–20 ifade kaydeder, her dosyanın söylenen metnini yazar (`tests/fixtures/utterances/` biçimi); `--audio` eval'i dosyalardan okuyacak şekilde genişletilir.

### 2026-12-19 — Ses girdisi eval'i (sentetik ses)
- Yapılan: `pnpm eval:voice -- --audio`: ifadeler macOS `say` (Türkçe ses Yelda) + `afconvert` ile `audio/mp4` (AAC) üretilip Vertex'e `inlineData` olarak gider (`packages/ai/src/speak.ts`; çıktılar `tests/fixtures/utterances/audio/`, git'e girmez). Raporda transkript sözcük hata oranı (`wordErrorRate`, bilgi amaçlı), `--only <metin>` süzgeci, hata satırlarında "duyulan". 6 yeni birim test (ai 18).
- Sonuç (gemini-3.5-flash, europe-west3, 37 ifade × 2 tur): araç 72/74 (%97,3), hayvan 48/48, tarih 48/50 (%96), sayı 16/16 (%100). Transkript WER ort. %22 (çoğu "12,5" ↔ "on iki buçuk" gibi rakam/yazı farkı), 40/74 birebir. Girdi 142k, çıktı 5k token (~0,3 $), gecikme p50 4,3 sn, en yavaş 7 sn.
- Hata: "Boncuk üç gün önce yavru attı" (beklenen `abortion`) iki turda da "yavruladı" duyuldu → `calving`. Metin girdisiyle doğruydu. Sentetik sesin mi modelin mi hatası olduğu ayrılamıyor; güvenlik açısından önemli (düşük ↔ doğum karışıyor): onay kartında duyulan transkript gösterilmeli, bu olay tipi için gerçek kayıtla ayrıca sınanmalı.
- Sınırlar: ses temiz, şivesiz, gürültüsüz → gerçek ahır kaydı için üst alt sınır; ifade seti uydurma; puanlayıcı yine veteriner sınırını (arınma/doz) denetlemiyor.
- Açık: gerçek konuşma kayıtları (mikrofon sayfasına "kaydı indir" düğmesi), gürültülü/şiveli kayıtlarla eval, `abortion`/`calving` ayrımı için ek ifadeler, puanlayıcıya veteriner sınırı kontrolü, eşzamanlı çağrı, düşük bitrate + IndexedDB kuyruğu (Faz 06), Android Chrome denemesi.
- Sonraki adım: ürün sahibinin gerçek ifade kayıtları; sonra `/faz 03`.

### 2026-12-19 — Mikrofon sayfasına Ayarlar'dan erişim
- Bulgu: iPhone'da (Brave/WebKit, iOS 16.7) `/dev/mikrofon` https üzerinde çalıştı: `audio/mp4;codecs=mp4a.40.2`, 13 sn, 297 KB (~180 kbps; konuşma için fazla → gerçek kayıtta `audioBitsPerSecond` düşük verilecek, TODO). `webm` iOS'ta yok. Ana ekrana eklenen uygulamada sayfaya ulaşılamadı: manifest `start_url: '/'`, rotaya bağlantı yoktu, PWA'da adres çubuğu yok.
- Yapılan: Ayarlar'ın altına yalnızca `DEV_TOOLS_ENABLED` iken "Geliştirici araçları → Mikrofon denemesi" bağlantısı; mikrofon sayfasında "Ayarlar" geri bağlantısı. `tr.ts` `devTools.*`. Üretimde (`VITE_APP_ENV=prod`) rota ve kayıt kodu pakete girmiyor (build'de `/dev/mikrofon` ve `MediaRecorder` dizgeleri yok; dev build'de var).
- Testler: lint, typecheck, check-tokens temiz; web 112 yeşil. Yeni birim testi yok (web'de bileşen test altyapısı yok; görünürlük tek `DEV_TOOLS_ENABLED` kapısı, build çıktısıyla doğrulandı). Mikrofon sayfası tarayıcıda yeniden denendi (kayıt, taşma yok, hata yok). Ayarlar ekranının kendisi oturum gerektirdiği için ekran görüntüsü alınmadı; mevcut satır stilini yeniden kullanıyor.
- Sonuç (PR #7 sonrası, canlı): iPhone Safari 16.6.2, ana ekran uygulaması (PWA) modunda kayıt çalıştı: `audio/mp4;codecs=mp4a.40.2`, 13 sn, 299,6 KB, "Ana ekran uygulaması: evet". iOS yolu (Safari + PWA) doğrulandı. Not: yalnızca ilk izin akışı denendi; PWA'da izin kalıcılığı (yeniden açılışta tekrar sorma) ve izin isteminin kullanıcıya açıklanması gerçek kayıt akışında ele alınacak.
- Açık: Android Chrome (`webm/opus`) denemesi ürün sahibinde. Düşük bitrate (`audioBitsPerSecond`) ve IndexedDB kuyruğu, ses girdisi eval'i (gerçek kayıtlar gerekir).

### 2026-12-18 — Ses spike: mikrofon test sayfası
- Yapılan: `/dev/mikrofon` (yalnızca `import.meta.env.DEV` veya `VITE_APP_ENV !== 'prod'` iken yönlendirilir; `dev/devTools.ts`). `MicButton` ile dokun-başlat/bitir, `AnalyserNode` seviye halkası, 30 sn otomatik durdurma, cihaz bilgisi (https, ana ekran uygulaması, MediaRecorder, desteklenen biçimler), kayıt listesi ve "Sonucu kopyala". Kayıt hiçbir yere gönderilmez ve saklanmaz. Yardımcılar `audio/recorder.ts` (saf: `pickMimeType` mp4/aac → webm/opus → ogg, `levelFromTimeDomain`, `formatDuration`, `buildReport`).
  Öz-eleştiri düzeltmeleri: dinlerken seviye halkası etiketin üstüne biniyordu (`MicButton` aralığı `gap-3` → `gap-8`; Faz 05 ana ekranını da etkiler); bitirme ipucu eklendi (`micTest.stopHint`). Yeni metinler `tr.ts` `micTest.*`.
- Testler: 10 yeni birim testi (web 112 yeşil); lint, typecheck, check-tokens temiz. Tarayıcı (Playwright Chromium, sahte mikrofon aygıtı bayraklarıyla gerçek `getUserMedia`, headless shell ve tam Chromium): kayıt → bitir → oynat `audio/mp4;codecs=mp4a.40.2`, ~3 sn, hata yok; mobil açık/koyu ve masaüstünde yatay taşma yok. Chromium `mp4` desteklediği için `webm/opus` yolu yalnızca birim testiyle doğrulandı.
- Açık: gerçek iPhone (Safari + ana ekran PWA) ve Android Chrome denemesi ürün sahibinde. `getUserMedia` https ister; yerel ağ `http://` adresi çalışmaz. Test için dal `main`'e birleşip `aala-weld.vercel.app/dev/mikrofon` açılmalı (veya tünel). Sonuç "Sonucu kopyala" ile paylaşılır. `apps/web/.env.local` hâlâ yok (yerelde sayfa Firebase anahtarı olmadan `auth/invalid-api-key` verir).
- Sonraki adım: telefon sonuçları; ardından ses girdisi eval'i, puanlayıcı sertleştirme; sonra `/faz 03`.

### 2026-12-17 — Ses eval spike: metin tarafı (K023)
- Yapılan: `packages/ai` çekirdeği — `tools.ts` (8 araç, zod tek kaynak, `transcript` zorunlu, Gemini işlev bildirimi), `context.ts` (bağlam bloğu, gün adı, `{today±N}` çözümü), `provider.ts` (`AiProvider`), `vertex.ts` (REST, bölge/model dışarıdan), `score.ts` (araç/hayvan/tarih/sayı), `prompts/interpret.tr.md` v0, `pnpm eval:voice` (`tsx`).
  Set: `ornek-set.json` düzeltildi (`milk_test` → `milk_session`), `uydurma-set.json` eklendi (31 UYDURMA ifade, `TODO(uzman)`). Vertex AI API etkinleştirildi (`aala-1a8bb`). K023: `europe-west3` + `gemini-3.5-flash`.
- Testler: `packages/ai` 12 birim testi (canlı modelsiz); lint, typecheck, domain 227, web 102, functions 33, fikstür 31 yeşil. Eval (canlı model): 37 ifade × 2 tur, araç 74/74, hayvan 48/48, tarih 50/50, sayı 16/16 (%100). Maliyet ~0,2–0,3 $, gecikme p50 ~4,5 sn (en yavaş 115 sn).
- Sınırlar: set uydurma ve kolay; ölçüm metinle (ses tanıma hatası yok); puanlayıcı `payload` alanlarını, `transcript`'i ve veteriner sınırını (arınma tarihi/doz üretimi) denetlemiyor; eval ardışık çalışıyor (74 çağrı >10 dk).
- Açık: puanlayıcıya veteriner sınırı kontrolü ve eşzamanlı çağrı; zor/gürültülü ifadeler ve sesle düzeltme; ses girdisi eval'i (kayıt dosyalarıyla); `apps/web/src/dev/` mikrofon sayfası (webm/opus, mp4/aac) ve iOS Safari PWA testi;
  ürün sahibi: gerçek sesli ifade kayıtları (yazıya dökülmüş), `europe-west1`'de model olmaması nedeniyle üretim bölgesi onayı (K023), `.mcp.json`/Java/Playwright yerel kurulumları kullanıcı makinesinde.
- Sonraki adım: mikrofon test sayfası, ardından ses eval'i; sonra `/faz 03`.

### 2026-12-17 — Canlı dağıtım ve duman testi (Faz 01 kapanışı)
- Yapılan: yerel ortam kuruldu (pnpm corepack ile, `pnpm install`, Temurin JDK 21 `~/.local/jdk-21`, Playwright Chromium); `.mcp.json` ile Firebase MCP; Firebase CLI girişi, `aala-1a8bb` doğrulandı.
  Functions güncel `main`'den yeniden dağıtıldı (eski şema `INVALID_ARGUMENT` sorunu giderildi). Servis hesabına `roles/datastore.user` ve `roles/firebaseauth.admin` verildi (K022). `docs/DAGITIM.md`: rol adımı, web+functions birlikte dağıtım uyarısı, yeni sorun giderme maddeleri.
- Canlı duman testi (`aala-weld.vercel.app`) geçti: Google girişi, onboarding (`every_milking`), ana ekran (yer tutucu), profil, logo (Storage'da `tenants/{id}/logo`), Veteriner daveti oluşturma ve ikinci hesapla kabul (Ekip listesinde Veteriner, `onMemberWrite` hatasız).
- Testler: kural testleri 125/125, E2E 72/72 (yerelde yeniden çalıştırıldı); domain 227, web 102, functions 33, fikstür 31 yeşil; typecheck temiz.
- Açık: Firebase web API anahtarını `aala-weld.vercel.app` alan adına kısıtla (repo public); canlıdaki test logosu ve ikinci test üyesi temizlenebilir; hata ekranında hangi cevabın reddedildiği gösterilmiyor (öneri); functions emulator'ı Node 26 ile çalışıyor, canlı Node 22 (yerel Node'u 22'ye sabitle); `firebase-functions` paketi eski uyarısı;
  ürün sahibi: `herd-pilot.ts` gerçek sürü, KVKK aydınlatma metni (`taslak-0`), Vercel Pro, App Check (Faz 04 öncesi), 05a saha testi.
- Sonraki adım: ses değerlendirme spike'ı (`pnpm eval:voice`, iOS PWA mikrofon testi), ardından `/faz 03`.

### 2026-12-14 — Sağım seansı modeli (K021)
- Yapılan: `milking` (`morning|noon|evening|day`) alanı; `packages/domain/src/milk/milking.ts` (`allowedMilkings`, `isValidMilking`, `compareMilkings`); events şeması, doküman, sözlük, `tr.ts` etiketleri. Firestore maliyeti değişmedi.
- Açık: kayıt arayüzü ve ses çözümlemesi (Faz 04/AI), delta KPI (Faz 03/06).

### 2026-12-14 — Bireysel süt ölçüm sıklığı: "Her sağımda"
- Yapılan: `testDayFrequency` enum'una `every_milking` eklendi (onboarding + ayar şeması), seçenek en üstte; soru başlığı "Bireysel süt ölçümü ne sıklıkla?"; özet metni ve sözlük güncellendi. Firestore maliyeti değişmedi.
- Testler: domain 218, web 102 yeşil; lint/typecheck temiz.
- Açık: Adım 2 (ayrı plan): olay şemasında `session: morning|evening|day` → sıralı `milking: 1..3` (K-kararı yazılacak, eski değerler okunurken eşlenir). TODO(uzman): sağım sayısı üst sınırı (şu an 3), "gün toplamı" ihtiyacı. Delta bazlı uyarılar Faz 03/KPI'da.
- Sonraki adım: Adım 2 planı.

### 2026-12-09 — Faz 01c-2 Adım 4 (işletme değiştirici ve logo)
- **İşletme değiştirici** (`tenants/TenantSwitcher`, mobil başlık + masaüstü kenar): yalnızca ≥ 2 üyelikte görünür; "Ad · Rol" listeler. Ad için oturum başına işletme başına 1 `getDoc` (tekilleştirilmiş, hata sessiz). Seçim `users/{uid}.preferredTenantId`'e en iyi çabayla yazılır (kural zaten var); yenilemede son seçilen açılır. Ekip/profil ekranları işletme değişince yeniden yüklenir, rol uygun değilse Ayarlar'a döner.
- **Logo** (Ayarlar > İşletme profili): istemci ortadan kare kırpar, 256 px'e küçültür, WebP (yoksa JPEG) üretir (~1–40 KB). Seçim Kaydet'e kadar yüklenmez; kayıtta önce dosya yüklenir, sonra profil yolu yazılır; kaldırmada dosya kayıttan sonra silinir (başarısız kayıtta işaret ve dosya birlikte kalır). Görsel olmayan dosya reddedilir. Gösterim adresi sayfayı bekletmez.
- **`storage.rules`**: yalnızca `tenants/{t}/logo`; üye okur, owner yazar/siler, `image/webp|jpeg`, ≤ 200 KB; rol claim'den okunur (Firestore çağrısı yok); diğer her yol kapalı. 16 yeni Storage kural testi (rol × işlem, MIME, boyut sınırı, başka işletme, geçersiz rol, logo dışı yollar).
- Profil ekranında: adı onboarding'de atlanmış işletme ad yazana kadar kaydedemez; artık nedeni ekranda yazıyor (E2E'nin bulduğu eksik).
- Maliyet: Firestore — değiştiricide üyelik başına 1 okuma/oturum (yalnızca çok işletmeli kullanıcıda), geçişte 1 yazma; logo Firestore'a dokunmaz (Storage işlemleri). Dinleyici yok.
- Testler: web 102, kurallar 125 (109 Firestore + 16 Storage), emulator 5; E2E **72/72** (Storage emulator eklendi: logo yükleme/WebP boyutu/256×256/kaldırma, iki işletmeli veteriner, tercih kaydı, yenileme).
- Dikkat: logo henüz yalnızca profil ekranında gösteriliyor (ana ekran Faz 05). Storage için kova ve `VITE_FIREBASE_STORAGE_BUCKET` gerekir (aşağıdaki dağıtım listesi). Native `<select>` bileşenleri tasarım yazı tipini devralır (`font-[inherit]`); açılan liste görünümü tarayıcıya aittir.

**Faz 01c-2 tamam.** Dağıtım öncesi kullanıcı tarafı listesi (hepsi bir arada):
1. Firebase konsolu > Firestore > Kurallar: `firestore.rules` yapıştır > Yayınla.
2. Firebase konsolu > Storage: etkinleştir (Blaze; konum europe-west1) > Kurallar: `storage.rules` yapıştır > Yayınla. Kova adını `VITE_FIREBASE_STORAGE_BUCKET` olarak `.env.local` ve Vercel'e ekle.
3. Functions: Cloud Shell'de `git clone` + `firebase login --no-localhost` + `pnpm install` + `firebase deploy --only functions` (`createTenant`, `createInvite`, `acceptInvite`, `onMemberWrite`); ilk dağıtımda Eventarc yetkisi için bir kez yeniden dene.
4. Authentication > Ayarlar > Yetkili alan adları: `localhost` ve Vercel alan adı (`aala-weld.vercel.app`); Google ve e-posta bağlantısı sağlayıcılarını aç.
5. Vercel ortam değişkenleri: `VITE_FIREBASE_*` değerleri.

### 2026-12-09 — Faz 01c-2 Adım 3 (davet arayüzü)
- `/ayarlar/ekip` (yalnızca owner, `invites.manage`): üyeler (rol seçimi, onaylı çıkarma, kendine dokunulamaz), davet oluşturma (rol kartları + yetki özeti), bağlantı bir kez gösterilir (Paylaş/Kopyala; kod bir daha okunamaz), açık davetler ve iptal.
- `/davet/:tenantId/:kod` (AuthGate dışında): oturum yoksa girişe yönlendirir ve dönüş yolunu `localStorage`'da (yalnızca giriş akışı için, e-posta anahtarı gibi) hatırlar; girişten sonra `LoginScreen` davet sayfasına döner. Kabul **yalnızca kullanıcı düğmeye basınca** yapılır. Hata mesajları: geçersiz/kullanılmış, süresi dolmuş, sınır, ağ.
- `authStore.acceptInvite` (claim yenileme döngüsü `createTenant` ile ortak `awaitRole`); üye adı Google adı, yoksa e-posta (≤100 karakter) — liste ve çıkarma onayı kimi gösterdiğini söylesin diye.
- Okuma bütçesi: Ekip ekranı açılışında ≤ 20 üye + ≤ 40 davet dokümanı (`limit`), işlemlerde yeniden okuma yok (yerel güncelleme). Dinleyici yok.
- Testler: web 89 (teamStore 7, link 3, acceptInvite 9); E2E 60/60: sahip bağlantı üretir (Firestore'da kod saklanmadan), davetli girişten sonra döner, kabul etmeden üyelik yok, veteriner rolü (Ayarlar'da profil/ekip yok, `/ayarlar/ekip` yönlendirir), kullanılmış bağlantı reddedilir, rol değişimi, davet iptali, üye çıkarma. Ekran görüntüleri `docs/screenshots/01c/13–18`.
- Dikkat: Çıkarılan üyenin token'ı yenilenene kadar (≤ ~1 saat) erişimi sürebilir (K020). Davet sayfasında hata sonrası kabul düğmesi açık kalır (yeniden deneme için).
- Sonraki: Adım 4 (işletme değiştirici, logo yükleme + `storage.rules`).

### 2026-12-09 — Faz 01c-2 Adım 2 (davet: sunucu tarafı)
- Domain: `tenant/invites.ts` (`InviteDocSchema`, `INVITE_ROLES` — owner yok, `MAX_MEMBERS=20`, `MAX_OPEN_INVITES=20`, 7 gün, `InviteCodeSchema`, `isInviteExpired`); `PERMISSIONS`'a `invites.manage` (owner).
- Functions: `createInvite` / `acceptInvite` (`core/invites.ts`, `adminInviteStore`); karar gerekçeleri K020. Kod yalnızca oluşturma yanıtında döner, saklanan özettir.
- Kurallar: `members` istemciden oluşturulamaz (owner yalnızca rolü değiştirir/çıkarır); `invites` owner okur/siler, istemci yazamaz. **Dağıtımda kuralların yeniden yapıştırılması gerekir.**
- Maliyet: davet oluştururken ~4 okuma + 2 `count()` (her biri 1 okuma) + 1 yazma; kabulde ~4 okuma + 2 `count()` + 3 yazma (üye, davet silme, kullanıcı). Yalnızca owner davet üretince/biri katılınca çalışır; dinleyici yok.
- Testler: domain +4 (217), functions +15 birim (33) + 2 emulator entegrasyonu (gerçek transaction/`count()`, eşzamanlı kabulde tek üyelik), kurallar 109 (üyelik oluşturma kapatıldı, davet erişimi, başka tenant); E2E 41/41 değişmedi.
- Sonraki: Adım 3 (Ayarlar > Ekip, paylaşım, `/davet/:tenantId/:kod` kabul akışı).

### 2026-12-09 — Faz 01c-2 Adım 1 (Ayarlar ve işletme profili)
- `/ayarlar` (liste; satırlar role göre, `can(role,'tenant.update')`) ve `/ayarlar/isletme` (owner). Home'daki geçici "Çıkış yap" Ayarlar'a taşındı; Home'da "Ayarlar" bağlantısı.
- Onboarding alanları ortak bileşene çıkarıldı (`onboarding/fields.tsx`, `answerOps.ts`); onboarding ve ayarlar aynı kuralları kullanır. Ayarlar tek sayfa, cevaba göre koşullu bölümler.
- `profileEditStore`: tek `getDoc` ile yükler; kayıtta `applyOnboarding(cevaplar, bugün, mevcut)` çalışır. Değişiklik varsa onay ekranı ("Sağım modu kapatıldı; eski ölçümler duruyor."), yoksa doğrudan kayıt. Yazılan: `profile`, `modules`, `features`, `settings` (mevcut ayarlar korunur, kapanan özelliğin ayarı silinmez). `plan`, `consent`, `onboarding` dokunulmaz.
- Maliyet: açılışta 1 okuma, kayıtta 1 yazma; dinleyici yok. Yeni kural gerekmedi (owner + bu 4 alan zaten kuralda).
- Testler: 9 yeni birim testi (toplam web 70); E2E 41/41 (profil değişikliği Firestore'da doğrulanıyor, sağım modu kapanıyor, test günü ayarı korunuyor).
- Dikkat: çevrimdışı kayıt 10 sn sonra hata gösterir; Firestore yazmayı kuyruğa aldığı için bağlantı gelince aynı içerik yine uygulanır (zararsız). Yeni kurulum kartı üretilmez, mevcutlar silinmez (K020'ye yazılacak).
- Sonraki: Adım 2 (davet sunucu tarafı).

### 2026-12-09 — Faz 01c-1 Adım 4 (uçtan uca doğrulama)
- `pnpm test:e2e` (`scripts/e2e-onboarding.mjs`): Auth+Firestore+Functions emulator ile gerçek tarayıcıda 37/37 kontrol. Senaryolar: ürün sahibi tam akış + Firestore doğrulaması, oturumsuz yönlendirme, hepsi atlanmış (8 kart, ≤1/gün), karma (parseller, ses saklama), çevrimdışı yeniden deneme (tek işletme oluşur), mobil/masaüstü × açık/koyu görsel kontrol. Ekran görüntüleri: `docs/screenshots/01c/`.
- E2E'nin bulduğu gerçek hatalar: (1) özet gösterilmeden "/"e yönlendirme (üyelik `tenantId`'den önce geliyordu) → `!o.submitting`; (2) yasal adımda eski "bağlantı geçersiz" hatası (StrictMode'da kullanılmış oobCode'un ikinci işlenmesi) → authStore'da bağlantı tekilleştirme + açılışta `clearError`.
- Görsel düzeltmeler: kırpılan odak halkası, "ayda 2" satır kırılması (NBSP), gizli kalan test günü alt sorusu (görünüme kaydırma).
- Dikkat: saat girişi AM/PM tarayıcı yerel ayarına bağlı; E2E süreleri otomasyon süresidir, gerçek kullanıcı süresi değil; Home'daki "Çıkış yap" geçici.
- Sonraki: 01c-2 (plan önce, onay sonra). Dağıtım 01c-2 sonrasına bırakıldı.

### 2026-12-09 — Faz 01c-1 Adım 3 (ekranlar ve yönlendirme)
- `/giris` (Google + e-posta bağlantısı; bağlantıyla dönünce otomatik tamamlama, adres saklı değilse onay alanı), `/kurulum` (8 ekran, `OnboardingFlow`), `AuthGate` (yükleniyor → oturum yok `/giris` → işletme yok `/kurulum` → ana ekran), geçici "Çıkış yap" düğmesi Home'da.
- Metinler `tr.ts`'te (≈90 yeni anahtar), domain özet satırları `tLine` ile Türkçeleşir; test: domain'in üretebildiği her satır `tr.ts`'te karşılıklı. iOS tarayıcısında ana ekrana ekleme rehberi (`needsIosInstallGuide`).
- Yasal adım: aydınlatma metni TASLAK yer tutucu (`TODO(uzman)`); KVKK kutusu zorunlu, ses saklama ayrı ve kapalı; bildirim izni bu fazda istenmez (Faz 09).
- Düzeltme (kendi incelememde): `LoginScreen` efekti tüm store'a bağlıydı, her durum değişiminde `completeEmailLink` tekrar tetiklenebilirdi; yalnızca açılışta çalışacak şekilde düzeltildi.
- Duman testi (gerçek Chromium): oturumsuz kullanıcı `/giris`'e yönleniyor, konsolda hata yok. Tam akış ve görsel doğrulama Adım 4'te (emulator E2E + ekran görüntüleri + öz-eleştiri).
- 60 web testi, lint/typecheck/build temiz.

### 2026-12-09 — Faz 01c-1 Adım 2 (onboarding bileşenleri ve store)
- `packages/domain`: `isStepComplete`, `clearStepAnswers`, `isSkippable`, `STEP_ANSWER_KEYS`; `DEFAULT_MILKING_TIMES` dışa açıldı. 213 domain testi.
- `apps/web`: `onboardingStore` (zustand/vanilla; cevaplar yalnızca bellekte, ileri/geri/atla, sağım ve ölçer seçiminde varsayılan doldurma, yasal adımda KVKK şartı, gönderimde `authStore.createTenant`, hatada cevaplar korunur, gönderim sırasında çift gönderim ve geri dönüş engelli, oluştuktan sonra geri yok) — 18 test. Bileşenler: `ChoiceCard` (≥72 px, seçili = küpe sarısı yüzey), `StepProgress`, `StepScreen`, `TextField`, `TimeField`; hepsi token'larla, metinler `tr.ts`'ten. Yasal metin sürümü `taslak-0` (`TODO(uzman)`).
- Bileşenlerin görsel doğrulaması Adım 3 ekranlarıyla birlikte (ekran görüntüsü + öz-eleştiri) yapılacak.
- Sonraki: Adım 3 (giriş ve onboarding ekranları, yönlendirme koruması, özet ekranı).

### 2026-12-09 — Faz 01c-1 Adım 1 (akış adımları ve rıza kaydı)
- `packages/domain`: `getOnboardingSteps`, `stepProgress`, `nextStep/previousStep` (koşullu adımlar `docs/10`'a göre; "3/6" sayacı özet hariç) ve `deriveScope` (varsayılan kapsam kuralı `applyOnboarding` ile ortak). 210 domain testi, yeni dosyalarda satır kapsamı %100.
- KVKK rızası: `createTenant` girdisine `consent {kvkkAccepted, textVersion, audioStorage}` eklendi; `kvkkAccepted: true` olmadan işletme oluşmaz; `tenants/{t}.consent {acceptedAt, textVersion, audioStorage}` olarak saklanır (ses saklama varsayılan kapalı). Hukuki metin `TODO(uzman)` — ekranda yer tutucu olacak.
- Sonraki: Adım 2 (web temel bileşenleri + `onboardingStore`).

### 2026-12-09 — Faz 01b Adım 4 (web auth modülü) — 01b tamam
- `apps/web/src/auth`: `authStore` (zustand/vanilla, enjekte edilen `AuthService` ile test edilebilir), `session` (claim → üyelikler, aktif işletme seçimi), `errors` (Firebase kodu → `tr.ts` anahtarı), `firebaseAuthService` (Google popup, e-posta bağlantısı, `createTenant` callable europe-west1, emulator bağlantısı), `useAuth` kancası. Ekran yok (01c).
- `createTenant` akışı: `requestId` ağ hatasında korunur (aynı istek tekrarlanır, çift işletme yok), kalıcı hatada (kota/geçersiz) temizlenir; sonra token yenilenir ve claim görünene kadar ≤4 deneme.
- 38 web testi (22 yeni). Okuma: oturum başına 1 (`users/{uid}`, tercih edilen işletme); yazma 0.
- E-posta bağlantısı için adres yalnızca giriş akışında `localStorage`'da (iş verisi değil; CLAUDE.md "iş verisi" yasağı kapsamı dışında).
- Firebase Auth "Authorized domains" listesinde Vercel alan adı ve `localhost` olmalı; e-posta bağlantısı dönüş adresi `/giris` (01c'de ekran).
- **Dağıtım henüz yapılmadı.** Kurallar ve Functions birlikte çalışır; 01c ekranları olmadan denenecek bir arayüz yok, bu yüzden dağıtımı 01c sonrasına bırakmayı öneriyorum (istenirse önce de yapılabilir).
- Sonraki: 01c (onboarding ekranları, özet ekranı, ayarlar/işletme profili, davet, işletme değiştirici).

### 2026-12-09 — Faz 01b Adım 3 (güvenlik kuralları)
- `firestore.rules`: kiracı + rol + modül kuralları (users, tenants, members, summary, animals, events, tasks, equipment, transactions, feedItems, protocols, stats, usage, rawInputs, parcels, seasons, leases). Tanımsız her şey kapalı. Alan şekli doğrulaması Faz 04'te.
- `tests/rules`: 98 test. Rol matrisi `PERMISSIONS`'tan üretilir (her rol × her işlem), her rol × her olay türü `canWriteEventType` ile karşılaştırılır; vet ve crop tür listelerinin kural dosyası ile domain'de aynı olduğu sınanır. Ayrıca kiracı izolasyonu (A→B tüm koleksiyonlar), kimliksiz erişim, `crop:false` iken crop yazımı (olay/parsel/sezon/kira), events append-only (silme yok, yalnızca iptal alanları), özet sürüm kuralı (K005), finans (worker/vet okuyamaz, advisor okur ama yazamaz), son owner koruması, kullanıcı profili.
- Doğrulama: 4 kasıtlı kural hatası (olay silme, crop kontrolü kaldırma, sürüm kuralı kaldırma, users create açma) enjekte edildi; ilgili 4 test yakaladı, kural geri yüklendi.
- Güvenlik kararları: `users/{uid}` istemciden oluşturulamaz/silinemez (aksi halde `ownedTenantCount` kotası sıfırlanırdı); `preferredTenantId` yalnızca üyesi olunan işletme; owner kendi üyeliğini değiştiremez/silemez.
- Maliyet: claim tabanlı rol kontrolü 0 okuma; crop olay/parsel/sezon/kira yazımında +1 `get()` (tenant dokümanı).
- Domain'e `parcel.write` eylemi eklendi. CI'a `test:functions-emu` adımı eklendi.
- Açık: Alan şekli doğrulaması (Faz 04), `stats/usage` okuma rolleri (Faz 10), davet ile üye ekleme sunucu yolu (01c), `storage.rules` (Faz 07).
- Sonraki: Adım 4 (web auth modülü), ardından kuralların sizin tarafınızda yapıştırılması ve Functions dağıtımı (Cloud Shell).

### 2026-12-09 — Faz 01b Adım 2 (Cloud Functions)
- `functions/`: `createTenant` (callable, europe-west1) ve `onMemberWrite` (Firestore trigger). Mantık `core/` altında saf ve enjekte edilen arayüzlerle (`TenantStore`, `ClaimsStore`); Admin SDK bağdaştırıcıları `adapters.ts`.
- `createTenant`: oturum zorunlu, zod doğrulama, tek Firestore **transaction** (tenant + owner üye + özet + görevler + ekipman + `users`), `requestId` ile idempotent (kimlik = sha256(uid:requestId)), kullanıcı başına ≤ 5 işletme, claim doğrudan yazılır (token hemen yenilensin). Yazma ≤ 19, okuma 2 (users + tenant var mı).
- Testler: 16 birim (sahte depolar: atomiklik, idempotency, kota, claims taşması) + 3 emulator entegrasyon (`pnpm test:functions-emu`: gerçek Firestore+Auth, eşzamanlı aynı istek tek işletme üretir).
- Dağıtım: `pnpm build:functions` esbuild ile `@suru/domain`+zod'u `dist-functions/index.js` içine gömer (Cloud Build workspace bağımlılığını çözemez); `firebase.json` `source: dist-functions`, predeploy otomatik build. Dağıtım henüz yapılmadı (Cloud Shell adımları Adım 3 sonunda).
- Bilinen sınır: üyesi kaldırılan kullanıcının mevcut ID token'ı süresi (≤ 1 saat) dolana kadar geçerli; `App Check` zorunluluğu Faz 04 öncesi.
- Sonraki: Adım 3 (güvenlik kuralları + kural testleri), Adım 4 (web auth modülü).

### 2026-12-09 — Faz 01b Adım 1 (tenant domain)
- `packages/domain`: `TenantDoc/MemberDoc/UserDoc` şemaları, `PERMISSIONS`/`can`/`canWriteEventType` (rol tablosunun tek kaynağı), `applyMembership` (claims güncelleme + 1000 bayt sınırı), `buildTenant` (onboarding → tenant, owner üyesi, ilk özet, görevler, ekipman; deterministik kimlikler). 195 domain testi, yeni dosyalarda satır kapsamı %100. Firestore maliyeti: 0.
- Varsayımlar: `plan: 'pilot'`; vet yalnızca treatment/vaccination/hoof_trim/pregnancy_check/body_condition/note yazar (`TODO(uzman)`); stats/usage okuma owner+manager.
- Sonraki: Adım 2 (Cloud Functions: `createTenant`, `onMemberWrite`), 3 (kurallar+testler), 4 (web auth modülü).

### 2026-12-09 — Faz 01a (onboarding domain)
- `packages/domain`: `OnboardingAnswersSchema`, `TenantConfigSchema`, `applyOnboarding(answers, today, current?)`; `docs/10`'daki 6 senaryo + ek kurallar (21 test, satır kapsamı %100). Firestore okuma/yazma: 0.
- Tüm cevaplar isteğe bağlı (atlanan = cevapsız). Modül dışı eski cevaplar yok sayılır, silinmez. Kartlar günde 1 olacak şekilde ertelenir; 1. gün = ertesi gün.
- Açık: `TODO(uzman)` ırk → `gestationDays`/`matureWeightKg`, ekipman bakım şablon aralıkları (şimdilik boş plan), koyu tema aralığı (sağım + 60 dk geçici). 3 sağım için varsayılan saatler ['05:00','13:00','21:00'] kullanıcı değiştirebilir başlangıç değeri.
- `setup.history` kartı "hayvanlar eklendikten sonra" koşulu Faz 07/kural motorunda; şimdilik 8. gün.
- Sonraki adım: 01b (Auth, tenant oluşturma callable, claims, güvenlik kuralları).

### 2026-12-09 — Faz 02 (domain çekirdeği)
- `packages/domain`: tarih yardımcıları (epoch-day), zod şemaları (olay birleşimi, ayarlar, görev, hayvan, işletme kayıtları, özet), `buildSummary`, takma ad/küpe çözümü (`resolveAnimalRef`), doküman boyut tahmincisi. `EventOf<T>`/`isEventOfType` ile tür daraltma.
- `tests/fixtures`: `herd-pilot` (20 baş, uydurma), `herd-edge` (11 uç durum), `herd-mixed` (parsel/kira/sezon/işlem); `fixtures.test.ts` bütünlük + özet boyutu (300 hayvan ≈ 59 KB) denetler.
- Karar notları: milk_test yalnızca AI girdisi, `milk_session` olarak saklanır; Firestore iç içe dizi desteklemez → `CompactAnimal` nesne.
- Açık: `TODO(uzman)` doğum `ease` değerleri, BCS ölçeği. `docs/03-veri-modeli.md` hâlâ tuple/milk_test diyor (Faz 04 öncesi düzeltilecek).
- Sonraki adım: Faz 01a veya `/faz 03` (onayınızla).

### 2026-12-09 — Barındırma (Vercel)
- Yapılan: `vercel.json` (monorepo derleme, SPA yönlendirme, PWA önbellek ve güvenlik başlıkları), K014. Yönlendirme/önbellek kuralları örnek yollarla doğrulandı, `apps/web` build'i temiz.
- Açık (ürün sahibi): Vercel'e GitHub deposunu bağla; Environment Variables (`VITE_FIREBASE_*`, `VITE_USE_EMULATORS=false`); Firebase Auth "Authorized domains"e Vercel alan adı;
  pilotlardan önce Hobby → Pro.
- Sonraki adım: `/faz 02`

### 2026-11-24 — Faz 05a
- Yapılan: `tokens.css` (açık/koyu, 7 aşama, tipografi, köşe), Tailwind yalnızca token'lara bağlı, tema değiştirici (Zustand), `prefers-reduced-motion`,
  Archivo yerel font, bileşenler (`EarTag`, `StageBadge`, `BigButton`, `KpiValue`, `TaskCard`, `MicButton`, `ConfirmationSheet`) ve `/dev/components` vitrini (yalnızca dev).
  Betikler: `check:tokens`, `check:design`. Kararlar: K013.
- Testler: web 8 birim testi, token ve kontrast denetimi temiz, Playwright design-check temiz (mobil+masaüstü, açık+koyu).
- Öz-eleştiri (ekran görüntüleri): görev kartı dar ekranda sıkışıyordu → Ertele metin sütununa alındı; `A · B` meta ayırıcıları kaldırıldı;
  kızıl tek öğeye indirildi; vitrin etiketleri `tr.ts`'e taşındı; onay kartı ayracı opaklık hatası düzeltildi.
- Açık: telefonda güneş altında + eldivenle vitrin testi ve ürün sahibi onayı (kabul ölçütü); Faz 05'te kaydırarak "Ertele"; yer tutucu PWA ikonları.
- Sonraki adım: `/faz 02`

### 2026-11-24 — Faz 00
- Yapılan: pnpm monorepo (web, domain, ai, reports, functions, tests/rules), strict TS, ESLint+Prettier, `domain/date.ts`,
  PWA kabuğu (MobileShell/DesktopShell, manifest TR), `i18n/tr.ts` + `t()`, Firebase emulator yapılandırması, kapalı kurallar,
  `persistentLocalCache` istemcisi, `readCounter`, CI (lint, typecheck, test, rules). K003 = europe-west1 kaydedildi.
- Testler: domain 16, web 5, kural testi 3 (emulator ile gerçekten çalıştırıldı). Lint, typecheck, build yeşil.
- Açık: gerçek Firebase projeleri (dev/staging/prod) + Blaze + bütçe alarmı ve `.firebaserc` proje kimlikleri; yer tutucu PNG ikonlar (05a/tasarım);
  telefonda yerel ağ üzerinden "ana ekrana ekle" kabul testi (ürün sahibi); `pnpm approve-builds` uyarısı (esbuild vb. — gerekirse onaylanacak).
- Sonraki adım: `/faz 05a`

### 2026-11-24 — Doküman incelemesi
- Yapılan: doküman paketi incelendi; `docs/ONERILER.md`, K005–K011, `.claude/commands/`, faz sırası eklendi.
- Açık: `docs/ONERILER.md` C/D bölümleri (alan modeli boşlukları) ilgili fazlarda ele alınacak.
- Sonraki adım: `/faz 00`

<!-- En yeni üstte. Biçim:
### YYYY-MM-DD — Faz NN
- Yapılan:
- Testler:
- Açık sorular / TODO(uzman):
- Sonraki adım:
-->
