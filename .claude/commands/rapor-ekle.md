---
description: Rapor kataloğuna yeni rapor ekle
argument-hint: <rapor kimliği ve amacı>
---
`docs/06-kpi-tanimlari.md` ve `docs/04-ses-ve-fotograf-girisi.md` (`show_report`) oku. Rapor: $ARGUMENTS
`packages/reports` kataloğuna ekle: `id`, başlık, açıklama, parametre zod şeması, veri bağımlılığı, bileşen.
Veriyi yalnızca `stats/{YYYY-MM}` veya `summary` üzerinden oku; ham olay taramasıyla çözüm kurma.
KPI hesabı `packages/domain/kpi` içinde saf fonksiyon olsun, elle hesaplanmış örnekle test edilsin.
Tahmini okuma maliyetini yaz, 3 sesli istek örneğini eval setine ekle.
