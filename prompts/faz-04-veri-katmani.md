# Faz 04 — Veri Katmanı

**Önce oku:** `docs/03-veri-modeli.md` (yazma deseni), `CLAUDE.md` Firestore kuralları

## Hedef
Tek noktadan geçen, bütçe bilinçli Firestore erişimi.

## Görevler
1. `commitRecord(drafts)`: olay(lar) → kural motoru → tek `writeBatch` (event, animals, tasks, summary, stats).
   `summary.version` artışı ve çakışmada yeniden deneme.
2. `useSummary()` — tek `onSnapshot`. Başka canlı dinleyici yok (lint kuralı veya kod incelemesi notu).
3. Sayfalı sorgu yardımcıları (`animalEvents(animalId, limit)`, `eventsByType`).
4. `voidEvent(id)` ve düzeltme akışı (yeni olay + `replacesEventId`).
5. Güvenlik kuralları: olay şekli doğrulama (zorunlu alanlar, tarih biçimi), `createdBy == auth.uid`,
   `summary.version` kuralı, `voidedAt` sadece bir kez set edilir, olay silme yasak.
6. Cloud Function: gece mutabakatı (özeti olaylardan yeniden hesapla, fark varsa düzelt + logla).
7. `rawInputs` 90 gün sonra temizleme (zamanlanmış fonksiyon).
8. Geliştirme modunda ekran köşesinde günlük okuma/yazma sayacı.

## Kabul ölçütleri
- Tipik bir gün simülasyonu (20 baş: 10 kayıt, ana ekran 15 açılış, 3 rapor) < 400 okuma, < 80 yazma — test olarak yazıldı.
- Çevrimdışı kayıt → bağlantı → doğru senkron (Playwright veya emulator testi).
