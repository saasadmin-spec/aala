# Sesli İfade Değerlendirme Seti

Kaynak: Ürün sahibi ve pilot işletmelerin 2–4 haftalık **sesli mesaj deneyi** (her olay, nasıl
söyleniyorsa öyle kaydedilir). Kayıtlar yazıya dökülüp bu klasöre JSON olarak eklenir.

- `{today}`, `{today-1}` gibi yer tutucular değerlendirme anında çözülür.
- `ornek-set.json` yalnızca biçim örneğidir; gerçek veriyle değiştirin/genişletin.
- Her prompt veya model değişikliğinden önce ve sonra `pnpm eval:voice` çalıştırılır.
- Kişisel veri (gerçek isim, telefon) içeren ifadeler anonimleştirilir.

## Gerçek kayıtlar (`--real`)

Ürün sahibinin kendi sesiyle, telefondan alınmış kayıtlar. **Repoya girmez** (repo herkese açık,
ses kişisel veridir): `gercek/` klasörü `.gitignore`'dadır.

1. Mikrofon sayfasından (Ayarlar → Mikrofon denemesi) kaydedip "Kaydı indir veya paylaş" ile Mac'e alın.
2. Dosyaları `gercek/` içine koyun; `gercek/gercek.local.json` içindeki `file` adlarıyla eşleştirin
   (kayıt sırasına göre `kayit-01.m4a`, `kayit-02.m4a`, …).
3. `gercek.local.json` biçimi: `{ "file", "text" (söylenen cümle), "context": "herd-pilot", "expected": [ToolCall], "notes" }`.
   Yalnızca `herd-pilot` fikstüründeki hayvan adları ve küpe numaraları kullanılır.
4. `pnpm eval:voice -- --real [--runs 2]`. Sentetik sesle karşılaştırmak için aynı komut `--audio` ile.
   Başkasının sesini kaydetmeyin; kayıtları paylaşmayın.

### Okunacak cümleler (kayit-01 … kayit-16, bu sırayla)

`gercek.local.json` bu listeye göre yazılır; yerelde kaybolursa buradan yeniden kurulur. 13–16 ilk
dört cümlenin (1, 3, 4, 7) ahır gürültüsünde tekrarıdır.

1. Sarıkız on dört, Benekli on bir buçuk, üç yüz on iki dokuz
2. Pamuk on altı, Gül on iki buçuk, Lale on üç
3. Boncuk üç gün önce yavru attı
4. Boncuk dün yavruladı
5. Fındık tohumlandı
6. Lale'ye dün gebelik kontrolü yaptık, gebe çıktı
7. Benekliyle Pamuğu dün kuruya ayırdık
8. İki yüz üç numara kuruya ayrıldı
9. Bugün Boncuk'un ayağını kestirdik
10. Sarıkız bugün kızgınlık gösterdi, öğleden sonra tohumlattık
11. Önümüzdeki iki haftada kaç inek kuruya ayrılacak
12. Sarı tohumlandı
13. Sarıkız on dört, Benekli on bir buçuk, üç yüz on iki dokuz  _(gürültülü ortamda)_
14. Boncuk üç gün önce yavru attı  _(gürültülü ortamda)_
15. Boncuk dün yavruladı  _(gürültülü ortamda)_
16. Benekliyle Pamuğu dün kuruya ayırdık  _(gürültülü ortamda)_

`sagim-set.json` uydurma sağım cümleleridir; bağlamında "sağım modu" geçen ifadeler uygulamanın sağım notuyla (`MILKING_NOTES`) gönderilir.
