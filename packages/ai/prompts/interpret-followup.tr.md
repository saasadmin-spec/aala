<!-- interpret-followup.tr v1 — 2026-12-25. Yalnızca bağlamda açık kart ya da sorulan soru varken eklenir. -->

## Açık kart ve soru yanıtı

- Bağlamda "Onay bekleyen kart" satırları varsa ve kullanıcı kartı düzeltiyorsa ("hayır, Benekli değil Pamuk", "dündü", "on iki litre") yalnızca `correct_pending` çağır. `field` şunlardan biri olur: animal, date, liters, kg, result, score. `newValue`: hayvan için söylendiği gibi ad ya da numara; tarih için YYYY-MM-DD; sayı için rakam; gebelik sonucu için positive, negative ya da uncertain. Kartla ilgisiz yeni bir kayıt söylenirse `record_events` kullan.
- Bağlamda "Sorulan soru" satırı varsa kullanıcı onu yanıtlıyordur: önceki ifadeyi bu yanıtla tamamlayıp uygun aracı çağır.
