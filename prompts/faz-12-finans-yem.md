# Faz 12 — Finans ve Yem Stoğu

**Önce oku:** `docs/06-kpi-tanimlari.md` (ekonomi), `docs/07-bitkisel-uretim.md` (yem köprüsü)

## Görevler
1. `transactions`: gelir/gider, kategori ağacı (yem, veteriner/ilaç, tohumlama, enerji, işçilik, kira, bakım, süt satışı, hayvan satışı, destek...).
2. Fatura fotoğrafı → taslak (Faz 07) bu modele bağlanır; sesle hızlı gider ("mazot aldık 3.500 lira").
3. Aylık süt fiyatı ve süt satışı girişi (mandıra ödemesi).
4. `feedItems`: satın alınan TMR ve diğer yemler; stok hareketleri; grup bazında günlük tüketim ayarı.
5. KPI: yem maliyeti/litre, IOFC, kategori dağılımı, litre başına toplam maliyet.
6. CFO raporları: aylık gelir-gider tablosu, nakit akışı (basit), "erkek buzağı: besi mi satış mı" karşılaştırma kartı
   (girdi varsayımları kullanıcıdan; sonuç deterministik hesap + LLM açıklaması).
7. Dışa aktarma: CSV (muhasebeciye).

## Kabul ölçütleri
- Ürün sahibinin son 3 aylık TMR faturalarıyla litre başına yem maliyeti hesaplanıyor ve elle hesapla tutuyor.
- Finans verisi worker rolüne kapalı (kural testi).
