# Faz 08 — Sağım Modu ve Süt Kaydı

**Önce oku:** `docs/04-ses-ve-fotograf-girisi.md` (sağım modu), `docs/06-kpi-tanimlari.md` (süt)

## Görevler
1. "Sağım modu" ekranı: büyük durum göstergesi, sağmal inek listesi (ölçülenler işaretlenir).
2. Sürekli segmentli dinleme; her segment bağımsız yorumlanır, sonuçlar listede birikir.
3. Oturum sonu: tek onay listesi + ölçümü eksik sağmallar.
4. Medya düğmesi (Bluetooth kulaklık) ile segment kontrolü — destek yoksa ekranda dev düğme.
5. Ayar: test günü sıklığı; ara günlerde `herd_milk_total` hızlı girişi ("bugün tanka 210 litre").
6. Arınma süresindeki inek için bilgi notu (R-HEALTH-01).
7. `stats` aylık süt sayaçları.

## Kabul ölçütleri
- 8 ineklik bir sağım oturumu, sağım sırasında eller kullanılmadan kaydedilebiliyor (ürün sahibinin işletmesinde saha testi).
