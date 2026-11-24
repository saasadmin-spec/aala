# Doküman İnceleme Önerileri (2026-11-24)

Durum: A ve B maddeleri karar olarak `KARARLAR.md` K005–K010'a işlendi. C ve D maddeleri ilgili fazın planında ele alınır (açık iş listesi).

## A. Mimari ve bütçe (karara bağlandı)
1. Çevrimdışı vs `summary.version` kuralı → K005
2. Gece mutabakatı okuma maliyeti, yaşa bağlı geçişler istemcide → K006
3. `deriveAnimal` tam geçmiş ister → hayvanda kompakt yaşam çizgisi (K007)
4. Yazma bütçesi: `milk_session` tek olay, analitik Firestore'a yazılmaz; özet boyutu hedefi 400 bayt/hayvan, Faz 02 testindeki 150 KB/300 hayvan (=500 bayt) ile uyumlu hale getirilecek (K008)
5. Tenant oluşturma callable Function (K009)

## B. Faz sırası (K010)
00 → 05a → 02 → 01 (01a/01b/01c) → ses eval spike → 03 → 04 → 05 → 06.
Ek: sağım modunda Screen Wake Lock, istemci tarafı sessizlik tespiti (segment başına AI maliyeti), gerçek iPhone'da standalone PWA mikrofon/MediaRecorder testi.

## C. Alan modeli boşlukları (Faz 02/03 planında ele alınacak)
- [ ] `natural_service` olayı (onboarding "boğa" seçeneği)
- [ ] `calving` payload: buzağı cinsiyeti/küpesi, ikiz, ölü doğum, güç doğum; küpesiz doğumda geçici kimlik
- [ ] `pregnancy_check: uncertain` kuralı (yeniden muayene)
- [ ] `death` / `sale` → hayvan pasif, açık görevler kapanır
- [ ] Süt ve et arınması ayrı alanlar (`milkWithdrawalUntil`, `meatWithdrawalUntil`); R-HEALTH-01 ikisini de izler
- [ ] Sütten kesme kaydı yoksa yaşa göre "tahmini" geri dönüşü
- [ ] Besi KPI'ları `docs/06`'ya eklenecek
- [ ] Bitkisel maliyet tek kaynak: transaction (`eventId` bağlı); `payload.cost` yalnızca taslak
- [ ] Fikstüre süt buzağısı ve kuru (yakın kuru olmayan) inek eklenecek
- [ ] `TODO(uzman)`: arınma süresindeki inekten süt kaydında uyarı düzeyi (bilgi mi, uyarı mı)

## D. KVKK ve yapay zekâ (K011)
- [ ] Aydınlatma metni: ses yurt dışına aktarım; açık rıza
- [ ] Sağlayıcı ücretli katman ve veri kullanım koşulları doğrulaması
- [ ] Araç çıktısında `transcript` zorunlu; `rawInputs`'a yazılır
- [ ] Verinin dışa aktarılması ve silme talebi için faz/görev ekle
- [ ] Hata izleme (Crashlytics/Sentry) ve içerik yönetici paneli planı
- [ ] Model adı Remote Config'te

## E. Küçük düzeltmeler
- [ ] Aşama renklerinin koyu tema değerleri (`docs/09`)
- [ ] Archivo latin + latin-ext alt kümeleme
- [ ] Sözlük: `young_bull` eşanlamlıları (tosun/dana/erkek buzağı)
- [ ] Çalışan daveti için tek dokunuşlu bağlantı akışı (Faz 01)
- [ ] Faz 01 prompt'u 01a/01b/01c olarak bölünecek
