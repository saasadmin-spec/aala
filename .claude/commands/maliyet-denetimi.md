---
description: Firestore okuma/yazma ve AI maliyet denetimi
---
`CLAUDE.md` "Firestore kuralları" ve `docs/02-mimari.md` maliyet bölümünü oku.
Kodda `onSnapshot` kullanımlarını (summary dışında yasak), `limit` içermeyen sorguları ve kayıt başına yazma
sayısını tara. Tipik gün simülasyonunu (10 kayıt, 15 ana ekran açılışı, 3 rapor) hesapla; ≤400 okuma / ≤80 yazma
hedefiyle karşılaştır. Özet doküman boyutunu (≤400 bayt/hayvan) ve AI çağrı/token sayaçlarını raporla. Bulguları tablo olarak sun.
