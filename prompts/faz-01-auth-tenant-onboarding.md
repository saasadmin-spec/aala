# Faz 01 — Kimlik, İşletme (Tenant) ve Onboarding

**Önce oku:** `docs/02-mimari.md` (çok kiracılık, roller), `docs/03-veri-modeli.md`

## Hedef
Kullanıcı giriş yapar, işletmesini oluşturur, modül seçer, üye davet eder. Kiracı izolasyonu testlerle kanıtlı.

## Görevler
1. Auth: Google ile giriş + e-posta bağlantısı. `users/{uid}` profili.
2. Onboarding (mobilde 4 kısa ekran, büyük düğmeler):
   a. İşletme adı ve il/ilçe (hava durumu ızgarası için)
   b. "Ne yapıyorsunuz?" → Hayvancılık / Çiftçilik / Her ikisi (`modules`)
   c. KVKK aydınlatma + açık rıza (ses dosyası saklama ayrı ve varsayılan kapalı)
   d. Bildirim izni + iOS için "ana ekrana ekle" rehberi
3. `tenants/{t}`, `members/{uid}` oluşturma; Cloud Function `onMemberWrite` → custom claims `{ t: { [tenantId]: role } }`.
4. Davet: bağlantı/kod ile üye ekleme, rol seçimi (owner, manager, worker, vet, advisor).
5. Birden fazla işletmeye üye kullanıcılar için işletme değiştirici.
6. Ayarlar ekranında modülleri sonradan açma/kapama (veri silinmez).
7. Güvenlik kuralları: `tenants/{t}/**` yalnızca claim'de o tenant olan; rol bazlı yazma (bkz. tablo).

## Kabul ölçütleri
- Kural testleri: A işletmesi üyesi B'yi okuyamaz/yazamaz; worker finans okuyamaz; advisor yazamaz.
- Modül seçimi `crop: false` iken crop koleksiyonlarına yazma reddedilir.
- Onboarding baştan sona telefonda 2 dakikadan kısa.
