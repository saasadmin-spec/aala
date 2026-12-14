# 10 — Onboarding (İlk Kurulum)

## İlke: iki katman

1. **İlk açılış (≤ 3 dakika):** uygulamanın doğru şekillenmesi için zorunlu sorular. Her soru tek
   ekran, büyük seçenek düğmeleri; her ekranda mikrofon da var (sesle cevap verilebilir).
   Her soru "Şimdilik geç" ile atlanabilir; atlanan soru kurulum kartına dönüşür.
2. **Kurulum kartları:** geri kalan sorular, kullanıcı uygulamayı kullanmaya başladıktan sonra
   "Bugün" listesinde günlere yayılmış kartlar olarak gelir (günde en fazla 1 kart, gecikmiş/acil
   görevlerin altında). Kart kapatılabilir; Ayarlar'dan her zaman tekrar ulaşılır.

Onboarding "Hazırsınız" ile bitmez; ilk değeri gösteren adımla biter: **"İlk küpenin fotoğrafını
çekin"** → toplu küpe kurulum modu (Faz 07).

## İlk açılış akışı

| # | Ekran | Soru / içerik | Cevap türü | Koşul |
|---|---|---|---|---|
| 1 | Hoş geldiniz | Çiftlik adı, il/ilçe, logo (isteğe bağlı) | Metin/ses, liste, fotoğraf | — |
| 2 | Faaliyet | Hayvancılık / Tarım / İkisi de | Tek seçim | — |
| 3 | Üretim yönü | Süt / Besi / İkisi de | Tek seçim | Hayvancılık açık |
| 4 | Sağım | Günde kaç sağım (2 / 3) ve saatleri | Tek seçim + saat seçici (varsayılan 05:30, 17:30) | Süt yönü |
| 5 | Süt ölçümü | Bireysel ölçüm yok / Mekanik ölçer / Elektronik ölçer / Sadece tank toplamı | Tek seçim + (ölçer varsa) test günü sıklığı | Süt yönü |
| 6 | Sürü büyüklüğü | Yaklaşık hayvan sayısı (1–20 / 21–50 / 51–150 / 150+) | Tek seçim | Hayvancılık açık |
| 7 | Yasal ve izinler | KVKK aydınlatma + açık rıza (ses saklama ayrı, varsayılan kapalı), bildirim izni, iOS ana ekrana ekleme rehberi | Onay | — |
| 8 | Özet ve ilk adım | "Uygulamanız buna göre hazırlandı" özeti (2–4 satır) + "İlk küpenin fotoğrafını çekin" | Eylem | — |

Tarım açıksa 6. adımdan sonra: **arazi sayısı ve sahiplik** (mülk / icar / ikisi) — tek ekran.

## Kurulum kartları (sonradan)

| Kart | Soru | Sıra |
|---|---|---|
| `setup.feed` | Yem tedariki: hazır TMR / kendi karması / kendi üretimi | 1. gün |
| `setup.breed` | Ağırlıklı ırk (Holstein, Simental, Montofon, Jersey, melez, diğer) | 2. gün |
| `setup.insemination` | Tohumlamayı kim yapıyor (veteriner / teknisyen / boğa); isimler | 3. gün |
| `setup.vet` | Veterinerinizi davet edin | 4. gün |
| `setup.equipment` | Ekipmanlarınızı işaretleyin (sağım ünitesi, süt tankı, yem karma makinesi, traktör, jeneratör…) | 5. gün |
| `setup.team` | Uygulamayı kimler kullanacak? Davet | 6. gün |
| `setup.milkSales` | Sütü nereye satıyorsunuz, fiyat nasıl belirleniyor | 7. gün |
| `setup.parcels` | Parsellerinizi ekleyin (tarım açıksa) | 2. gün |
| `setup.history` | Eski defter/kayıt fotoğraflarını içe aktarın | Hayvanlar eklendikten sonra |

## Veri

```ts
interface OnboardingAnswers {
  farmName: string;
  province?: string; district?: string;
  logoAssetPath?: string;
  activity: 'livestock' | 'crop' | 'both';
  production?: 'dairy' | 'beef' | 'both';
  milkingsPerDay?: 2 | 3;
  milkingTimes?: string[];               // ['05:30', '17:30']
  milkMeasurement?: 'none' | 'mechanical_meter' | 'electronic_meter' | 'tank_only';
  testDayFrequency?: 'every_milking' | 'weekly' | 'twice_monthly' | 'monthly';
  herdSizeBand?: '1-20' | '21-50' | '51-150' | '150+';
  parcelCountBand?: '1-5' | '6-20' | '20+'; landTenure?: 'owned' | 'leased' | 'both';
  // kurulum kartlarından gelenler:
  feedSupply?: 'bought_tmr' | 'own_mix' | 'own_production';
  breed?: string;
  inseminationBy?: { kind: 'vet' | 'technician' | 'bull'; names: string[] };
  equipment?: EquipmentType[];
  milkBuyer?: string;
}
```

Tenant dokümanında `profile: OnboardingAnswers` + `onboarding: { completedSteps: string[]; skipped: string[]; completedAt?: string }`.

## `applyOnboarding()` — saf fonksiyon

`packages/domain/onboarding/applyOnboarding.ts`

```ts
applyOnboarding(answers: OnboardingAnswers, current?: TenantConfig): {
  modules: { livestock: boolean; crop: boolean };
  features: {                    // modül içindeki özellik bayrakları
    milking: boolean;            // süt yönü
    milkingMode: boolean;        // bireysel ölçüm (mekanik/elektronik) varsa
    fattening: boolean;          // besi yönü
    feedCostFromInvoices: boolean;
  };
  settingsPatch: Partial<Settings>;      // sağım saatleri, bildirim saatleri, test günü, ırk varsayılanları
  equipmentDrafts: EquipmentDraft[];     // seçilen ekipmanlar + şablon bakım planları
  setupCards: TaskDraft[];               // atlanan ve sonraya kalan sorular
  summaryLines: string[];                // özet ekranı için i18n anahtarları + parametreler
}
```

Kurallar:
- Aynı cevaplar → aynı çıktı. Cevap sonradan değişirse fonksiyon tekrar çalışır; **veri silinmez**,
  yalnızca özellikler gizlenir/gösterilir (ör. besi kapatılırsa besi kayıtları arşivde kalır).
- `milkMeasurement: 'none' | 'tank_only'` → sağım modu kapalı; süt KPI'ları tank toplamından.
- `production: 'beef'` → kuruya ayırma ve süt kuralları üretilmez; ağırlık ve besi KPI'ları açılır.
- `feedSupply: 'own_production'` ve tarım kapalı → "Tarım modülünü açalım mı?" kurulum kartı.
- Sabah sağım saati → sabah bildirim saati (sağımdan 30 dk sonra) ve koyu tema zaman aralığı önerisi.
- Irk → `matureWeightKg`, `gestationDays` önerileri (`TODO(uzman)`: ırk tablosu veterinerle doğrulanacak).

### Test senaryoları (zorunlu)

1. Ürün sahibi: hayvancılık, süt, 2 sağım, mekanik ölçer, 1–20 baş, hazır TMR
   → `milkingMode: true`, `crop: false`, `feedCostFromInvoices: true`, test günü ayda 2.
2. Karma pilot: ikisi de, süt, 2 sağım, sadece tank, kendi üretimi → `crop: true`, `milkingMode: false`, `setup.parcels` kartı.
3. Besi işletmesi: hayvancılık, besi → süt özellikleri kapalı, sağım soruları hiç sorulmadı.
4. Sadece tarım → hayvancılık modülü kapalı, hayvan soruları sorulmadı.
5. Tüm sorular atlandı → güvenli varsayılanlar + tüm kurulum kartları.
6. Cevap değişikliği (mekanik ölçer → sadece tank) → sağım modu gizlenir, geçmiş süt ölçümleri korunur.

## Tasarım notları

- Üstte ilerleme çubuğu (adım sayısı koşullara göre değişir; "3/6" yazısı ile).
- Seçenekler tam genişlikte, en az 72 px yükseklikte kartlar; her seçeneğin altında bir satırlık
  açıklama ("Mekanik ölçer: sağımda her ineğin sütünü göz ile okuyorsunuz").
- Seçim yapılınca otomatik ilerleme yok; "Devam" düğmesi aktifleşir (yanlış dokunmaya karşı).
- Logo yükleme isteğe bağlı ve küçük; atlanması görsel olarak teşvik edilir.
- Özet ekranı, kullanıcının cevaplarının **uygulamada neyi değiştirdiğini** düz cümlelerle söyler.
