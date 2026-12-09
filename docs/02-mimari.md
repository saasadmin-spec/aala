# 02 — Mimari

## Genel akış

```
[Telefon / PWA]
  Büyük buton ─► kayıt (MediaRecorder) ─► IndexedDB kuyruğu (çevrimdışıysa bekler)
        │
        ▼
  packages/ai  ──► Firebase AI Logic (Gemini, App Check korumalı)
        │          bağlam: takma ad sözlüğü, bugünün tarihi, araç şemaları
        ▼
  Araç çağrıları (JSON) ─► zod + domain doğrulama ─► ONAY KARTI
        │
        ▼ (kullanıcı onaylarsa)
  packages/domain kural motoru ─► writeBatch: olay + hayvan + özet + görevler
        │
        ▼
  Firestore (kalıcı yerel önbellek) ◄── tek onSnapshot: summary/current

[Cloud Functions]
  - Her sabah 06:00 (Europe/Istanbul): görev taraması + FCM bildirimleri
  - Gece: özet mutabakatı (istemcinin yazdığı özeti olaylardan yeniden hesaplayıp karşılaştırır)
  - Üyelik değişince custom claims güncelleme
  - Hava durumu: bölge ızgarası başına günlük çekim (crop modülü ve ısı stresi)
```

## Neden yazmalar istemciden?

Kayıt onayı kullanıcının cihazında yapılır ve çevrimdışı çalışmalıdır. Cloud Function tetikleyicisi
ile her olayda sunucu hesaplaması yapmak hem çevrimdışını bozar hem maliyeti artırır. Bunun yerine:
kural motoru istemcide çalışır, sonuçlar tek batch'te yazılır, güvenlik kuralları şekli ve kiracıyı
doğrular, gece mutabakatı tutarsızlıkları düzeltir ve loglar.

## Çok kiracılık

- Yol yapısı: `tenants/{tenantId}/<koleksiyon>/...`
- Roller: `owner`, `manager`, `worker`, `vet`, `advisor` (salt okunur)
- Custom claims: `{ t: { [tenantId]: role } }` — Cloud Function tarafından, `members` dokümanı
  değişince yazılır. İstemci claim değişince token yeniler.
- Claims boyut sınırı (1000 bayt) nedeniyle çok sayıda işletmeye bakan veteriner için ~20 tenant
  sonrası yedek yol: kural içinde `members/{uid}` dokümanını `get()` ile okumak (her değerlendirme
  1 okuma maliyetidir; sadece yedek olarak).
- Tenant dokümanı `modules: { livestock: bool, crop: bool }` taşır. Arayüz ve kurallar buna göre.

## Rol yetkileri (özet)

| İşlem | owner | manager | worker | vet | advisor |
|---|---|---|---|---|---|
| Olay kaydı | ✓ | ✓ | ✓ | ✓ (sağlık) | — |
| Hayvan ekle/çıkar | ✓ | ✓ | — | — | — |
| Finans | ✓ | ✓ | — | — | okuma |
| Ayarlar, üyeler | ✓ | — | — | — | — |
| Protokol düzenleme | ✓ | ✓ | — | ✓ | — |

## Çevrimdışı

- Firestore `persistentLocalCache` + `persistentMultipleTabManager`.
- Ses/fotoğraf kuyruğu IndexedDB'de (`idb` kütüphanesi). Durumlar: `queued → processing → awaiting_confirmation → done | failed`.
- Kuyruk işlenince kullanıcıya bildirim/kart: "3 sesli kayıt onayınızı bekliyor".
- Kural motoru tamamen istemcide çalıştığı için görevler çevrimdışı da güncellenir.

## Bildirimler

- FCM web push. iOS'ta yalnızca ana ekrana eklenmiş PWA'da çalışır; onboarding bunu adım adım gösterir.
- Sabah taraması tenant başına yalnızca `summary/current` okur (1 okuma) ve vadesi gelen görevleri bildirir.
- Kullanıcı bildirim saatini ve sessiz saatleri ayarlayabilir.

## Maliyet modeli ve izleme

- Blaze planı + bütçe alarmı (ör. aylık 10 USD eşik). Ücretsiz kotalar Blaze'de de geçerli.
- Hedef: tenant başına ≤ 400 okuma/gün → ücretsiz okuma kotası (50.000/gün) ≈ 100+ aktif tenant.
- AI maliyeti: tenant başına günlük çağrı sayısı ve token kullanımı `usage/{YYYY-MM-DD}` dokümanında
  sayaç olarak tutulur (gün sonunda tek yazma; istemci tarafında biriktirilir).
- Geliştirme modunda `readCounter` sarmalayıcısı her sorguyu sayar ve konsola yazar.

## Ortamlar

Web uygulaması Vercel'de barındırılır (bkz. `KARARLAR.md` K014); backend Firebase'dedir.

`dev` (emulator), `staging`, `prod` — üç ayrı Firebase projesi. Bölge önerisi: `europe-west1`
(kesin karar `KARARLAR.md`'de kaydedilir; Firestore konumu sonradan değiştirilemez).

## Güvenlik ve KVKK

- Aydınlatma metni ve açık rıza onboarding'de.
- Ses dosyaları varsayılan saklanmaz; transkript ve AI çıktısı `rawInputs` içinde 90 gün tutulur.
- Tenant verisinin tamamını dışa aktarma (JSON/CSV) ve silme talebi akışı.
- App Check zorunlu (AI Logic ve Storage için).

## Gelecek: cihaz entegrasyonu

Olay modeli kaynaktan bağımsızdır (`source: 'device'`). Tasma ham verisi Firestore'a yazılmaz;
ağ geçidinde veya ayrı bir zaman serisi deposunda işlenir, Firestore'a yalnızca anlamlı olaylar
(`heat_alert`, `rumination_drop`) düşer.
