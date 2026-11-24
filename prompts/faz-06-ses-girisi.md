# Faz 06 — Sesli Giriş

**Önce oku:** `docs/04-ses-ve-fotograf-girisi.md` (tamamı), `CLAUDE.md` ilke 2 ve 3, `docs/KARARLAR.md` K002

## Hedef
Büyük butona basıp konuşarak bir veya birden fazla olayı kaydetmek; sesle rapor/hayvan açmak.

## Görevler
1. `packages/ai`: `AiProvider` arayüzü (`interpret({ audio | text, context, tools })` → `ToolCall[]`),
   Firebase AI Logic uygulaması, App Check. Model adı `config/`'ten.
2. Araç şemaları (`record_events`, `show_report`, `show_animal`, `ask_advisor`, `complete_task`,
   `correct_pending`, `undo_last`, `clarify`) — zod'dan JSON Schema üret, tek kaynak.
3. Sistem talimatı şablonu (`packages/ai/prompts/interpret.tr.md`): Türkçe tarım ağzı, sayı okuma,
   göreli tarih, belirsizlikte `clarify`, hesap yapmama, ID uydurmama. Şablon versiyonlanır.
4. İstemcide `animalRefs` → `animalId` deterministik eşleme (aliasIndex, shortTag, bulanık eşleme eşiği).
5. Kayıt: MediaRecorder (webm/opus + iOS mp4/aac), maksimum süre, ses seviyesi göstergesi.
6. Çevrimdışı kuyruk (IndexedDB) ve durum makinesi; göreli tarih kayıt anına göre çözülür.
7. Onay kartı entegrasyonu + sesle düzeltme (`correct_pending`).
8. `rawInputs` kaydı (transkript, araç çağrıları, sonuç: onay/düzeltme/red, düzeltilen alanlar).
9. `pnpm eval:voice`: `tests/fixtures/utterances/` setine karşı doğruluk raporu (araç, hayvan, tarih, sayı).
10. AI kullanım sayacı (`usage/{gün}`).

## Kabul ölçütleri
- Değerlendirme setinde: araç seçimi ≥ %95, hayvan eşleme ≥ %95, tarih ≥ %95, sayı ≥ %95 (ilk hedef; gerçek setle yeniden belirlenir).
- Hiçbir yol onay kartını atlayarak yazmıyor (test).
- Uçak modunda kayıt → bağlantı → onay kartı bildirimi.
