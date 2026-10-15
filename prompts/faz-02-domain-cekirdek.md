# Faz 02 — Domain Çekirdeği

**Önce oku:** `docs/03-veri-modeli.md`, `docs/08-sozluk.md`

## Hedef
`packages/domain` içinde tüm tipler, zod şemaları, olay modeli ve test fikstürleri.

## Görevler
1. zod şemaları: `Animal`, `DomainEvent` (type'a göre discriminated union payload), `Task`,
   `Summary`, `Settings` (+ `defaultSettings.ts`, değerler `docs/05`'teki tablodan), `Equipment`,
   `Transaction`, `FeedItem`, `Parcel`, `Lease`, `Season`.
2. Takma ad normalizasyonu: Türkçe küçük harf (İ/ı doğru), aksan ve boşluk temizliği, `buildAliasIndex()`.
   Çakışan takma adlarda çakışma listesi döner (ses akışı `clarify` için kullanacak).
3. `shortTag` türetme (son 4 hane) ve TÜRKVET küpe formatı doğrulaması.
4. Fikstür: `tests/fixtures/herd-pilot.ts` — ürün sahibinin işletmesi:
   8 sağmal inek, 3 yakın kuru dönem inek, 2 gebe düve, 3 boş düve, 3 sütten kesilmiş dişi buzağı,
   1 sütten kesilmiş erkek buzağı. Gerçekçi ama uydurma isim/tarihlerle olay geçmişi üret;
   dosyanın başına "ürün sahibi gerçek verilerle değiştirecek" notu ekle.
5. Ek fikstür: `herd-mixed.ts` (karma işletme, 2 parsel + 1 icar).

## Kabul ölçütleri
- Şemalar `Summary` boyutunu ölçen bir testle birlikte: 300 hayvan < 150 KB.
- Normalizasyon testleri: "SARIKIZ", "sarıkız", "Sarı kız" aynı anahtara iner; "Sarı" ile "Sarıkız" çakışmaz.
