# Faz 11 — Ekipman ve Planlı Bakım

**Önce oku:** `docs/05-kural-motoru.md` (R-EQ)

## Görevler
1. Ekipman kaydı (plaka fotoğrafından veya sesle): tür (`milking_unit`, `milk_tank`, `mixer_wagon`, `tractor`, ...), marka, model, seri no, kurulum tarihi.
2. Bakım planı şablonları (`contentLibrary`) + tenant'a özel düzenleme; aralık: gün veya çalışma saati.
3. `hour_meter` sesli kayıt ("karma makinesi saat bin iki yüz elli"); günlük ortalama kullanım tahmini.
4. R-EQ kuralları, görevler, arıza kartı ve kapanış.
5. Bakım geçmişi ve maliyet (Faz 12 finans bağlantısı).

## Kabul ölçütleri
- Ürün sahibinin ekipmanları (6'lı sağım ünitesi, süt tankı, yem karma makinesi) için plan kuruldu ve ilk görevler doğru tarihte üretildi.
- Şablonlarda doğrulanmamış değerler `TODO(uzman)` ile listelendi.
