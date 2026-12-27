# 08 — Terim Sözlüğü (Arayüz TR ↔ Kod EN)

Yeni bir alan terimi gerektiğinde önce buraya bakın; yoksa ekleyin ve aynı PR'da kullanın.

| Türkçe (arayüz) | Kod | Not |
|---|---|---|
| İşletme / çiftlik | `tenant` | |
| Üye, çalışan | `member` | roller: owner, manager, worker, vet, advisor |
| Hayvan | `animal` | |
| Kulak küpesi | `earTag` | TR + 12 hane |
| Kısa küpe no | `shortTag` | genelde son 4 hane |
| Takma ad | `alias` | "Sarıkız", "Benekli" |
| Süt buzağı | `suckling_calf` | |
| Sütten kesilmiş buzağı | `weaned_calf` | |
| Düve | `heifer` | |
| Gebe düve | `pregnant_heifer` | |
| Dana (erkek, besi) | `young_bull` | |
| Sağmal inek | `lactating_cow` | |
| Kuru dönem / kuruda inek | `dry_cow` | |
| Yakın kuru dönem / doğum öncesi | `closeUp` | doğuma ~21 gün |
| Doğum, buzağılama | `calving` | |
| Kızgınlık | `heat` / `estrus` | olay: `heat_observed` |
| Tohumlama | `insemination` | |
| Gebelik muayenesi | `pregnancy_check` | |
| Yavru atma | `abortion` | |
| Kuruya ayırma | `dry_off` | |
| Sütten kesme | `weaning` | |
| Gönüllü bekleme süresi | `voluntaryWaitingPeriod` | VWP |
| Boş gün sayısı | `daysOpen` | |
| Buzağılama aralığı | `calvingInterval` | |
| Arınma süresi (ilaç) | `withdrawal` | süt / et ayrı |
| Ağız sütü | `colostrum` | |
| Vücut kondisyon skoru | `bodyCondition` | BCS |
| Tırnak kesimi | `hoof_trim` | |
| Süt kontrolü (bireysel ölçüm) | `milk_test` | |
| Tank sütü toplamı | `herd_milk_total` | |
| Süt ölçeri okuması | `kg` | mekanik ölçer; litreye K031 ile çevrilir (`liters`) |
| Somatik hücre sayısı | `scc` | |
| Rasyon | `ration` | |
| Toplam karma rasyon | `tmr` | |
| Yem karma makinesi | `mixer_wagon` | ekipman türü |
| Süt soğutma tankı | `milk_tank` | ekipman türü |
| Sağım seansı | `milking` | `morning` (sabah), `noon` (öğlen, yalnızca 3 sağımda), `evening` (akşam), `day` (seanssız gün toplamı) |
| Sağım ünitesi | `milking_unit` | ekipman türü |
| Görev | `task` | |
| Ertelemek | `snooze` | |
| Arazi / parsel | `parcel` | |
| Mülk | `owned` | sahiplik türü |
| İcar (kira) | `leased` | sahiplik türü |
| Kira sözleşmesi | `lease` | |
| Ekim sezonu | `season` | parsel × yıl × ürün |
| Toprak işleme | `tillage` | |
| Ekim | `sowing` | |
| Gübreleme | `fertilizing` | |
| İlaçlama | `spraying` | |
| Sulama | `irrigation` | |
| Biçim | `mowing` | |
| Hasat | `harvest` | |
| Tarla (arayüzde parsel) | `parcel` | arayüz metni "Tarla" |
| İşlem takvimi | `season.plan` | ekimden gün sayısı |
| Hasat öncesi bekleme | `preHarvestIntervalDays` | kullanıcının girdiği gün |
| Hizmet alımı (kiralık biçim vb.) | `service_purchase` | |
| Dekar | `decare` | 1 da = 1000 m² |
| Yem kalemi | `feedItem` | |
| Gelir / gider | `transaction` (`income` / `expense`) | |
| Ham girdi (ses/foto) | `rawInput` | |
| Onay kartı | `confirmationCard` | |
| Taslak (fatura, ekipman plakası) | `draft` | `drafts/{id}`; muhasebe/ekipman modülüne kadar saklanır |
| Olay fotoğrafı | `photos` | olaya eklenen Storage yolu |
| Toplu kurulum | `bulkSetup` | küpe fotoğraflarından hayvan ekleme |
| İlk kurulum | `onboarding` | |
| Kurulum kartı | `setupCard` | `setup.*` görevleri |
| Üretim yönü: süt / besi | `production: dairy / beef` | |
| Mekanik süt ölçer | `mechanical_meter` | |
| Test günü | `testDay` | bireysel süt ölçüm günü |
| Her sağımda ölçüm | `every_milking` | `testDayFrequency` değeri: her ineğin her sağımı kaydedilir |
