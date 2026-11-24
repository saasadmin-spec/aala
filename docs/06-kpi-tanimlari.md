# 06 — KPI Tanımları

> Referans aralıklar yaygın kullanılan uluslararası değerlerdir; ırk, bölge ve sistem farkına göre
> değişir. Arayüzde "referans" olarak gösterilir, tenant ayarından değiştirilebilir.
> Tüm hesaplamalar `packages/domain/kpi` içinde saf fonksiyonlardır ve testlidir.

## Küçük sürü istatistiği uyarısı

8 sağmal inekli bir işletmede bir ineğin sonucu oranları ±%12 oynatır. Bu yüzden:
- Oranlar varsayılan olarak **son 12 ay kayan pencere** ile hesaplanır.
- Her KPI ile birlikte örnek sayısı (`n`) gösterilir.
- `n` eşiğin altındaysa (ör. < 5 olay) değer gri gösterilir: "Henüz yeterli veri yok, eğilim olarak yorumlayın".
- Danışman açıklamaları bu belirsizliği metne yansıtır.

## Üreme

| KPI | Formül | Gerekli veri | Referans |
|---|---|---|---|
| Buzağılama aralığı (gün) | Ardışık iki doğum arası gün ortalaması | `calving` | ~380–400 (12,5–13 ay) |
| Boş gün sayısı | Doğum → gebe kalınan tohumlama tarihi | `calving`, `insemination`, pozitif `pregnancy_check` | ≤ 115–130 |
| Gebelik başına tohumlama | Toplam tohumlama / gebelik sayısı | aynı | inek ≤ 2,0–2,5; düve ≤ 1,5 |
| Gebe kalma oranı (%) | Gebelikle sonuçlanan / toplam tohumlama | aynı | inek ~%35–45; düve ~%55–65 |
| Kızgınlık tespit oranı (%) | Tohumlanan uygun 21 günlük dönem / uygun dönem | uygun gün hesaplaması | > %60 |
| 21 günlük gebelik oranı (%) | Gebe kalan / uygun 21 günlük dönem | aynı | ≥ %20 iyi, ≥ %25 çok iyi |
| İlk tohumlama günü | Doğum → ilk tohumlama | — | VWP + 0–21 gün |
| İlk buzağılama yaşı (ay) | Doğum tarihi → ilk doğum | düve doğum tarihi | 22–24 |
| Yavru atma oranı (%) | Atma / gebelik | `abortion` | < %5 |

## Süt

| KPI | Formül | Referans / not |
|---|---|---|
| Sağmal inek başına günlük süt (L) | Test günü bireysel ölçümler veya tank toplamı / sağmal sayısı | Kendi eğilimi önemli |
| Sürü inek başına günlük süt | Tank toplamı / (sağmal + kuru) | |
| Sağmal oranı (%) | Sağmal / (sağmal + kuru) | ~%83–87 |
| Laktasyon günü ortalaması (DIM) | Ortalama doğumdan bu yana gün | ~150–180 dengeli sürü |
| Pik süt ve pik günü | Bireysel laktasyon eğrisinden | Eğri bileşeni |
| Tahmini 305 gün verimi | Test günü değerlerinden enterpolasyon (MVP: doğrusal; ileride Wood modeli) | "Tahmini" etiketiyle |
| Tank SCC (hücre/ml) | Mandıra/laboratuvar sonucu girişi | < 200.000 iyi |

## Buzağı ve sürü sağlığı

| KPI | Formül | Referans |
|---|---|---|
| Buzağı ölüm oranı 0–60 gün (%) | Ölen / doğan | < %5 |
| Yıllık sürüden çıkarma oranı (%) | Çıkarılan inek / ortalama inek sayısı | ~%25–35; nedenlere göre kırılım |
| Klinik mastitis vakası / 100 inek / yıl | `treatment` (şikâyet: mastitis) | Eğilim |

## Ekonomi (CFO)

| KPI | Formül | Not |
|---|---|---|
| Sağmal inek başına günlük yem maliyeti | Grup yem tüketimi × birim fiyat / sağmal | TMR: fatura birim fiyatı; kendi yemi: hesaplanmış maliyet |
| Litre süt başına yem maliyeti | Günlük yem maliyeti / günlük süt | En önemli verimlilik göstergesi |
| Yem maliyeti üzerindeki gelir — IOFC | (Süt geliri − yem maliyeti) / sağmal inek / gün | Süt fiyatı aylık girilir |
| Litre başına toplam maliyet | Tüm giderler / satılan süt | Aylık |
| Kategori bazında gider dağılımı | Yem, veteriner, enerji, işçilik, kira, bakım… | |
| Düve yetiştirme maliyeti | Doğumdan ilk buzağılamaya düve başına gider | İleri faz |

## Bitkisel üretim (crop)

| KPI | Formül |
|---|---|
| Dekar başına verim | Hasat miktarı / ekili alan |
| Dekar başına maliyet | Sezon giderleri (kira payı dahil) / alan |
| Ton (veya ton kuru madde) başına maliyet | Sezon giderleri / hasat (KM oranı girildiyse KM bazında) |
| Kendi üretim vs. piyasa farkı | Ton maliyeti − girilen piyasa fiyatı |

## Uygulama notları

- Aylık `stats/{YYYY-MM}` dokümanı sayaçları tutar (doğum sayısı, tohumlama sayısı, gebelik,
  süt toplamı, gider toplamları). KPI'lar bu sayaçlardan + gerektiğinde sınırlı olay sorgusundan hesaplanır.
- `summary.kpi` gece fonksiyonu veya ilgili kayıt anında güncellenir; ana ekran KPI'yı buradan okur.
