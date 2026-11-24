# Faz 03 — Kural Motoru

**Önce oku:** `docs/05-kural-motoru.md` (tamamı), `CLAUDE.md` ilke 3

## Hedef
Olaylardan hayvan durumu ve görevleri türeten, %100 deterministik ve kapsamlı test edilmiş motor.

## Görevler
1. `deriveAnimal()` durum makinesi: R-REPRO, R-DRY, R-CALF, R-HEIFER, R-BULL, R-HEALTH kuralları.
2. `deriveEquipment()` iskeleti (R-EQ; ayrıntı Faz 11).
3. Görev üretimi: `dedupeKey`, otomatik kapanma (`rule_resolved`), pencere (`dueDate`/`windowEnd`).
4. `diffTasks(existingOpen, drafts)` → oluşturulacak / kapatılacak / değişmeyen.
5. Ayar değişince yeniden hesaplama.
6. Her kural için `docs/05`'teki test zorunlulukları.
7. Fikstür anlık görüntü testi: `today = 2026-10-15` sabit, herd-pilot görev listesi.

## Dikkat
- Varsayılan değerleri koda sabit yazma; `Settings`'ten oku.
- Bir kuralın biyolojik doğruluğundan emin değilsen `TODO(uzman)` bırak ve listele.

## Kabul ölçütleri
- `packages/domain/rules` satır kapsamı ≥ %95.
- Anlık görüntü çıktısı kullanıcıya özet olarak gösterildi ("bugün herd-pilot için şu görevler üretiliyor") ve kullanıcı gerçek hayatla karşılaştırıp onayladı.
