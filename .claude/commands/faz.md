---
description: Bir geliştirme fazını başlat (örn. /faz 03)
argument-hint: <faz no, örn. 03 veya 05a>
---
`prompts/faz-$ARGUMENTS-*.md` dosyasını bul ve oku. Ardından `CLAUDE.md`'yi ve o dosyadaki "Önce oku" listesini oku.
`docs/ILERLEME.md` ve `docs/KARARLAR.md`'ye bakarak önceki fazların bittiğini doğrula (faz sırası README'dedir).
Kod yazmadan önce plan sun: etkilenen dosyalar, veri modeli değişikliği, tahmini Firestore okuma/yazma maliyeti,
eklenecek testler, ~300 satırlık adımlara bölünmüş sıra. Onay gelmeden kodlamaya başlama.
