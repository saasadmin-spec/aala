# Faz 10 — Rapor Kataloğu, KPI ve Masaüstü Dashboard

**Önce oku:** `docs/06-kpi-tanimlari.md`, `docs/04` (`show_report` aracı)

## Hedef
Sesle istenen raporların, sabit ve testli bir bileşen kataloğundan açılması.

## Görevler
1. `packages/domain/kpi`: `docs/06`'daki formüller, `n` ve yetersiz veri işareti.
2. `packages/reports` kataloğu (her biri: `id`, başlık, açıklama, parametre zod şeması, veri bağımlılığı, bileşen):
   `herd_overview`, `repro_calendar`, `animal_milk_curve`, `herd_milk_trend`, `kpi_repro`,
   `kpi_milk`, `upcoming_calvings`, `dry_off_list`, `heifer_pipeline`, `feed_cost_per_liter`,
   `iofc_trend`, `expense_breakdown`, `equipment_due` (+ crop raporları Faz 13'te).
3. Katalog açıklamaları `show_report` aracına otomatik enjekte edilir (model sadece listeden seçer).
4. Danışman açıklama kutusu: KPI değerleri + referans + n → kısa Türkçe yorum (LLM yorumlar, hesaplamaz).
5. Masaüstü dashboard: düzenlenebilir ızgara, katalogdaki bileşenleri kullanır.
6. `stats/{YYYY-MM}` sayaçlarının geriye dönük yeniden hesaplanması (içe aktarma sonrası için).

## Kabul ölçütleri
- "Son iki ayda Sarıkız'ın süt grafiği", "bu yıl kaç doğum bekliyoruz", "litre başına yem maliyetimiz ne"
  gibi 20 örnek sesli istek doğru rapora gidiyor (eval setine eklendi).
- Her KPI fonksiyonu elle hesaplanmış örneklerle test edildi.
