# 05 — Kural Motoru ve Biyolojik Takvim

> ⚠️ Aşağıdaki varsayılan değerler yaygın kabul gören literatür aralıklarına dayanır ancak ırk,
> bölge ve işletme pratiğine göre değişir. **Canlıya almadan önce işletmenin veteriner hekimiyle
> gözden geçirilmeli** ve tenant ayarlarından değiştirilebilir olmalıdır. Kod içinde sabit
> yazılmaz; `defaultSettings.ts` + tenant `settings` birleşimi kullanılır.

## Tasarım

```ts
// packages/domain/rules
deriveAnimal(animal: AnimalIdentity, events: DomainEvent[], settings: Settings, today: ISODate)
  : { state: DerivedState; tasks: TaskDraft[]; warnings: Warning[] }

deriveEquipment(eq, events, settings, today) : { tasks: TaskDraft[] }
deriveLeases(leases, settings, today) : { tasks: TaskDraft[] }  // crop
```

- Saf fonksiyonlar; `today` dışarıdan verilir. Aynı girdi → aynı çıktı.
- Olaylar tarihe göre sıralanıp bir durum makinesinden geçirilir; `voidedAt` olanlar yok sayılır.
- Görev `dedupeKey` = `ruleId:targetId:cycleKey` (ör. `R-REPRO-03:a17:2026-03-02`).
  Var olan açık görev yeniden üretilmez; koşulu ortadan kalkan açık görev otomatik kapatılır (`dismissed`, sebep: `rule_resolved`).
- Her kural `ruleId`, açıklama, tetikleyici, görev penceresi ve ilgili protokol referansı taşır.

## Varsayılan parametreler

| Ayar | Varsayılan | İzin verilen aralık | Açıklama |
|---|---|---|---|
| `gestationDays` | 280 | 270–295 | Tohumlamadan beklenen doğuma |
| `estrusCycleDays` | 21 | 18–24 | Kızgınlık döngüsü |
| `returnHeatWindow` | 18–24 | — | Tohumlama sonrası geri dönüş kızgınlığı penceresi |
| `pregnancyCheckDays` | 32 | 28–45 | Tohumlama → gebelik muayenesi |
| `voluntaryWaitingDays` | 50 | 40–70 | Doğum → ilk tohumlamaya uygunluk |
| `noHeatAlertDays` | 70 | 55–90 | Doğumdan sonra hâlâ kızgınlık kaydı yoksa uyarı |
| `dryOffBeforeCalving` | 60 | 45–70 | Beklenen doğumdan önce kuruya ayırma |
| `closeUpBeforeCalving` | 21 | 14–28 | Yakın kuru / doğum öncesi gruba alma |
| `weaningAgeDays` | 60 | 42–90 | Sütten kesme değerlendirmesi |
| `heiferBreedingAgeMonths` | 14 | 12–17 | Düve tohumlama değerlendirme yaşı |
| `heiferBreedingWeightRatio` | 0.55 | 0.5–0.65 | Ergin ağırlığa oran (ağırlık girildiyse) |
| `matureWeightKg` | 650 | — | Irka göre ayar |
| `colostrumHours` | 2 | 1–6 | Doğum sonrası ilk ağız sütü için hedef |
| `freshCowCheckDays` | 10 | 7–14 | Doğum sonrası yakın takip süresi |
| `heatWindowDays` | 3 | — | Beklenen kızgınlığın ± penceresi |
| `dryOffWindowDays` | 5 | — | Kuruya ayırma hedefinin ± penceresi |
| `calvingPrepDays` | 7, 1 | — | Doğum hazırlığı hatırlatmaları (gün kala) |
| `calvingOverdueDays` | 7 | — | "Doğum kaydı yok" uyarısı |
| `heiferStageMonths` / `bullStageMonths` | 6 / 6 | — | Düve / genç boğa aşaması |
| `repeatBreedingCount` | 3 | — | Tekrarlayan tohumlama eşiği |
| `pregnancyRecheckDays` | 7 | — | Belirsiz muayene sonrası (TODO(uzman)) |
| `newbornCareDays` | 1 | — | Yenidoğan görevlerinin açık kaldığı gün (TODO(uzman)) |
| `closeUpGroups` | "Yakın kuru" | — | Bu gruptaki hayvana "yakın kuru gruba al" görevi üretilmez |
| `calfRegistrationDays` | — | — | Yasal bildirim süresi; boşsa görev üretilmez (TODO(uzman)) |

## Kurallar — Üreme (R-REPRO)

| ID | Tetikleyici | Görev / sonuç |
|---|---|---|
| R-REPRO-01 | `calving` | Durum `lactating_cow`, `voluntary_waiting`; `lactationNo` +1; doğum sonrası takip görevi (protokol: fresh-cow) |
| R-REPRO-02 | Doğum + `voluntaryWaitingDays` | Durum `eligible`; "kızgınlık takibi" izleme görevi |
| R-REPRO-03 | Doğum + `noHeatAlertDays` ve kızgınlık/tohumlama yok | Uyarı: "Kızgınlık görülmedi — veteriner muayenesi önerilir" |
| R-REPRO-04 | `heat_observed` (tohumlama yok) | Sonraki beklenen kızgınlık: +`estrusCycleDays` (±3 gün pencere) |
| R-REPRO-05 | `insemination` | Durum `inseminated`; geri dönüş kızgınlığı izleme penceresi; +`pregnancyCheckDays` muayene görevi |
| R-REPRO-06 | `pregnancy_check` pozitif | Durum `pregnant`; `expectedCalvingDate` = son tohumlama + `gestationDays`; kuruya ayırma ve yakın kuru görevleri planlanır |
| R-REPRO-07 | `pregnancy_check` negatif | Durum `eligible`; kızgınlık izleme |
| R-REPRO-08 | `abortion` | Gebelik ve ilgili görevler iptal; uyarı + veteriner yönlendirmesi; laktasyon durumu kullanıcıya sorulur |
| R-REPRO-09 | Tohumlama sayısı ≥ 3 ve gebe değil | "Tekrarlayan tohumlama" uyarısı (veteriner) |

## Kurallar — Kuru dönem ve doğum (R-DRY)

| ID | Tetikleyici | Görev |
|---|---|---|
| R-DRY-01 | Beklenen doğum − `dryOffBeforeCalving` | "Kuruya ayır" (pencere: ±5 gün) |
| R-DRY-02 | Beklenen doğum − `closeUpBeforeCalving` | "Yakın kuru gruba al" + protokol: transition |
| R-DRY-03 | Beklenen doğum − 7 ve − 1 | Doğum hazırlığı hatırlatmaları (doğum bölmesi, kolostrum hazırlığı) |
| R-DRY-04 | Beklenen doğum + 7 ve kayıt yok | Uyarı: "Doğum kaydı yok — kontrol et" |

## Kurallar — Buzağı ve düve (R-CALF / R-HEIFER)

| ID | Tetikleyici | Görev |
|---|---|---|
| R-CALF-01 | `calving` (yavru oluşturuldu) | "Ağız sütü verildi mi?" (hedef: `colostrumHours`), göbek bakımı, küpe ve yasal bildirim görevi (süre: tenant ayarı — `TODO(uzman)`: mevzuattan doğrula) |
| R-CALF-02 | Yaş = `weaningAgeDays` | "Sütten kesme değerlendirmesi" (yem tüketimi kontrol listesiyle) |
| R-CALF-03 | `weaning` | Durum `weaned_calf` |
| R-HEIFER-01 | Dişi ≥ 6 ay | Durum `heifer` |
| R-HEIFER-02 | Yaş ≥ `heiferBreedingAgeMonths` (ve ağırlık varsa oran ≥ eşik) | Durum `eligible`; kızgınlık takibi |
| R-HEIFER-03 | Gebelik pozitif | Durum `pregnant_heifer`; R-DRY-02/03 düveler için de geçerli (kuruya ayırma yok) |
| R-HEIFER-04 | Gebe düve doğurdu | Durum `lactating_cow`, `lactationNo` = 1 |
| R-BULL-01 | Erkek ≥ 6 ay | Durum `young_bull`; "besi mi, satış mı?" danışman kartı (CFO) |

## Kurallar — Sağlık (R-HEALTH) — yalnızca takip, öneri yok

| ID | Tetikleyici | Sonuç |
|---|---|---|
| R-HEALTH-01 | `treatment` ve `milkWithdrawalUntil` girildi | `withdrawalUntil` alanı; bitişe kadar ana ekranda kırmızı rozet; süt kaydında bilgi notu |
| R-HEALTH-02 | Protokoldeki aşı tarihi geldi | Aşı görevi (protokol tenant'ın veterinerince onaylanmış olmalı; onaysız protokol görev üretmez) |

## Kurallar — Ekipman (R-EQ)

| ID | Tetikleyici | Görev |
|---|---|---|
| R-EQ-01 | Takvim aralığı doldu (ör. her 30 gün) | Bakım görevi |
| R-EQ-02 | Çalışma saati eşiği (son `hour_meter` + ortalama günlük kullanımdan tahmin) | Bakım görevi; tahmin olduğu belirtilir |
| R-EQ-03 | `breakdown` | Açık arıza kartı; kapanana kadar özet uyarısı |

Örnek varsayılan planlar (`TODO(uzman)`: üretici kılavuzlarıyla doğrula): sağım ünitesi
memelik lastikleri değişimi, vakum pompası yağ kontrolü, süt tankı soğutma kondenser temizliği,
yem karma makinesi bıçak ve yağlama.

## Test zorunlulukları

- Her kural için: tetikleme günü, bir gün önce/sonra, eksik veri, iptal edilen olay.
- Senaryolar: tohumlama → negatif → yeniden tohumlama → pozitif; yavru atma; doğum kaydı gecikmesi;
  düve → gebe düve → ilk doğum; ayar değişikliğinin görev tarihlerini yeniden hesaplaması.
- `tests/fixtures/herd-pilot.ts` üzerinde anlık görüntü (snapshot) testi: bugünkü tarih sabitlenip
  üretilen görev listesi kaydedilir; her değişiklikte fark incelenir.
