# Faz 07 — Fotoğraf Girişi

**Önce oku:** `docs/04-ses-ve-fotograf-girisi.md` (fotoğraf akışı)

## Görevler
1. Kamera butonu: çekim veya galeriden seçim; istemcide yeniden boyutlandırma.
2. Model fotoğraf türünü sınıflandırır (küpe, fatura, ekipman plakası, sağlık, defter sayfası) ve
   uygun aracı çağırır; kullanıcı türü tek dokunuşla değiştirebilir.
3. Küpe: TR + 12 hane çıkarımı → format doğrulama → mevcut hayvan veya yeni hayvan taslağı.
   **Toplu kurulum modu:** art arda küpe fotoğrafı + her birine sesle isim ("bu Sarıkız").
4. Fatura: tedarikçi, tarih, kalemler, tutar, KDV → `transaction` + `feed_purchase` taslağı (Faz 12 hazır değilse yalnızca saklanmış taslak).
5. Sağlık fotoğrafı: ilgili olaya ek (Storage, tenant yolu altında). Teşhis üretilmez; arayüz metni bunu açıkça belirtir.
6. Defter sayfası içe aktarma: toplu olay taslakları → tek onay listesi.
7. `storage.rules`: tenant ve rol kontrolü, boyut ve MIME sınırı.

## Kabul ölçütleri
- Ürün sahibinin 20 hayvanı toplu kurulum moduyla 10 dakikanın altında sisteme alınabiliyor (saha testi).
- OCR'ı düşük güvenli alanlar onay kartında vurgulanıyor.
