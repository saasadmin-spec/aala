# 07 — Bitkisel Üretim Modülü (`crop`)

Onboarding'de "çiftçilik" veya "her ikisi" seçilirse açılır; sonradan da açılabilir, veri kaybı olmaz.
Pilot: ürün sahibinin yakın çevresindeki karma işletmeler (hızlı geri bildirim).

## Zincir

**Parsel → Sezon → İşlemler → Hasat → Yem stoğu → Rasyon (ileride)**

## Veri

```ts
interface Parcel {
  id: string; name: string; aliases: string[];
  areaDecare: number;
  ownership: 'owned' | 'leased';
  cadastral?: { province?: string; district?: string; village?: string; block?: string; parcelNo?: string };
  boundary?: GeoJSON.Polygon;      // GPS ile yürüyerek veya haritada çizim
  gridId?: string;                 // hava durumu ızgarası
  active: boolean;
}

interface Lease {
  id: string; parcelIds: string[];
  lessor: string; startDate: ISODate; endDate: ISODate;
  amount: number; currency: 'TRY'; unit: 'per_decare' | 'total';
  payments: { dueDate: ISODate; amount: number; paidTxId?: string }[];
}

interface Season {
  id: string; parcelId: string; year: number;
  crop: string;                    // 'silage_corn', 'alfalfa', 'wheat', 'barley', 'vetch_mix'...
  sowingDate?: ISODate; areaDecare: number;
  status: 'planned' | 'active' | 'harvested' | 'closed';
}
```

Tarla işlemleri ortak `events` koleksiyonunda (`parcelId`, `seasonId` ile). Maliyetler `payload.cost`
ve/veya bağlı `transaction` ile. Kira ödemeleri sezonlara alan oranında paylaştırılır.

## Yem stoğu köprüsü

- `harvest` olayı onaylanınca ilgili `feedItem` stoğu artar; birim maliyet = sezon toplam maliyeti / hasat miktarı.
- Çok biçimli ürünlerde (yonca) maliyet biçimlere hasat miktarı oranında dağıtılır.
- Satın alınan yem (`feed_purchase`) ile aynı yapı → CFO karşılaştırması: "kendi üretim mi, satın alma mı?"
- Anonim kıyas (ileride, açık rıza ile): bölgedeki üretim maliyetleri vs. tenant'ın alım fiyatı.

## Takvim ve uyarılar

MVP (Faz 13):
- Kira ödeme tarihleri (R-LEASE-01)
- Sezon planı görevleri: kullanıcı ekim tarihini girince ürün şablonundan önerilen işlem takvimi
  (şablonlar `contentLibrary` içinde, `TODO(uzman)`: bölge ve ürün bazında ziraat mühendisiyle doğrula)
- İlaçlama kaydında girilen **hasat öncesi bekleme süresi** → "Bu parsel şu tarihe kadar biçilmemeli / hayvana verilmemeli" (R-CROP-PHI). Uygulama ilaç önermez.

İleri faz:
- Hava durumu (paylaşılan `weather/{gridId}`): ilaçlama penceresi (rüzgâr, yağış), kuru ot biçimi için
  ardışık kurak gün sayısı, don uyarısı. Ticari kullanım lisansı uygun bir sağlayıcı seçilecek (`KARARLAR.md`).
- Isı stresi (THI) uyarısı — livestock modülüne de hizmet eder.
- Destek ve sigorta takvimi (ÇKS, yem bitkileri destekleri, TARSİM): içerik yönetici panelinden yıllık güncellenir.
- ÇKS belgesi fotoğrafından parsel içe aktarma.
- Uydu bitki örtüsü indeksi (NDVI) — değerlendirme aşamasında.

## Rasyon (ileri faz)

- Deterministik optimizasyon (doğrusal programlama), grup ihtiyaçları kabul görmüş standartlara
  (ör. NASEM) dayalı tablolardan; LLM yalnızca sonucu açıklar.
- Yem analizi yoksa tablo değerleriyle "tahmini" etiketi + analiz önerisi.
- Zooteknist/beslemeci onay akışı (paylaşım bağlantısı).

## Ses örnekleri (değerlendirme setine eklenecek)

- "Kuzey tarladaki yoncayı bugün biçtik, yüz seksen balya çıktı"
- "Dere kenarına dün otuz kilo arpa ektik dekara, mibzeri Hasan abiden kiraladık iki bin lira"
- "Mısır tarlasına üre attık, on iki çuval"
