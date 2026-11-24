# Faz 13 — Bitkisel Üretim Çekirdeği

**Önce oku:** `docs/07-bitkisel-uretim.md` (tamamı)

## Hedef
Karma pilot işletmelerin parsel, kira, sezon, işlem ve hasat kayıtlarını sesle tutması ve
kendi ürettikleri yemin ton maliyetini görmesi.

## Görevler
1. Parsel kaydı: ad, takma adlar, dekar, sahiplik, kadastro bilgisi; harita çizimi (GPS ile yürüyerek / elle).
2. Kira sözleşmesi ve ödeme takvimi (R-LEASE-01 görevleri).
3. Sezon oluşturma ve ürün şablonundan önerilen işlem takvimi (şablonlar `TODO(uzman)` doğrulamalı).
4. Tarla olayları sesle (bkz. `docs/07` ses örnekleri; eval setine ekle) ve maliyet bağlama.
5. Hasat → `feedItem` stoğu ve birim maliyet; çok biçimli ürünlerde dağıtım.
6. İlaçlama kaydında girilen hasat öncesi bekleme süresi uyarısı (R-CROP-PHI).
7. Raporlar: parsel bazında maliyet ve verim, kendi üretim vs. piyasa.
8. Modül kapalı tenant'larda hiçbir crop arayüzü görünmez.

## Kabul ölçütleri
- Pilot karma işletmede bir sezonun kayıtları girildi; silaj ton maliyeti işletme sahibinin kendi hesabıyla karşılaştırıldı.
