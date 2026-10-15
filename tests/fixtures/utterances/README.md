# Sesli İfade Değerlendirme Seti

Kaynak: Ürün sahibi ve pilot işletmelerin 2–4 haftalık **sesli mesaj deneyi** (her olay, nasıl
söyleniyorsa öyle kaydedilir). Kayıtlar yazıya dökülüp bu klasöre JSON olarak eklenir.

- `{today}`, `{today-1}` gibi yer tutucular değerlendirme anında çözülür.
- `ornek-set.json` yalnızca biçim örneğidir; gerçek veriyle değiştirin/genişletin.
- Her prompt veya model değişikliğinden önce ve sonra `pnpm eval:voice` çalıştırılır.
- Kişisel veri (gerçek isim, telefon) içeren ifadeler anonimleştirilir.
