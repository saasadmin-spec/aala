# 03 — Veri Modeli (Firestore)

Kaynak gerçek: **olaylar** (`events`). Hayvan durumu, görevler ve özet, olaylardan kural motoruyla
türetilir ve okuma maliyetini düşürmek için denormalize olarak saklanır.

## Koleksiyon haritası

```
users/{uid}                                 profil, tercih edilen tenant, bildirim tokenları
  push{slot, devices}, lastDigestOn        bildirim tercihi ve cihazlar (K033)
tenants/{tenantId}                          ad, profile, modules, features, settings, onboarding, plan, createdAt (bkz. docs/10)
tenants/{t}/members/{uid}                   role, displayName, invitedBy, joinedAt
tenants/{t}/invites/{sha256(kod)}           role, createdBy, createdAt, expiresAt (yalnızca sunucu yazar; bkz. K020)
tenants/{t}/summary/current                 ANA EKRAN DOKÜMANI (tek canlı dinleyici)
tenants/{t}/animals/{animalId}              kimlik + türetilmiş güncel durum
tenants/{t}/events/{eventId}                tüm kayıtlar (hayvan, ekipman, tarla, yem)
tenants/{t}/tasks/{taskId}                  kural motorunun ürettiği görevler
tenants/{t}/equipment/{equipmentId}         ekipman + bakım planları
tenants/{t}/transactions/{txId}             gelir/gider
tenants/{t}/financeStats/{YYYY-MM}          aylık gelir/gider toplamı (yalnızca finans yetkisi, K036)
tenants/{t}/prices/{priceId}                süt satış ve yem alış fiyat geçmişi (K032)
tenants/{t}/drafts/{draftId}                fotoğraftan fatura/plaka taslağı (Faz 07)
tenants/{t}/feedItems/{feedId}              yem kalemi, günlük tüketim, son sayım, alımlar (fiyatsız, K036)
tenants/{t}/protocols/{protocolId}          aşı/bakım protokolleri (tenant'a özel kopya)
tenants/{t}/stats/{YYYY-MM}                 aylık özetler (raporlar bunu okur)
tenants/{t}/rawInputs/{inputId}             ses/foto girdisi, transkript, AI çıktısı (90 gün)
tenants/{t}/usage/{YYYY-MM-DD}              AI ve Firestore kullanım sayaçları
tenants/{t}/parcels/{parcelId}              (crop) parseller
tenants/{t}/leases/{leaseId}                (crop) kira sözleşmeleri
tenants/{t}/seasons/{seasonId}              (crop) parsel × yıl × ürün; işlem takvimi `plan` (K037)
weather/{gridId}                            paylaşılan hava durumu (tenant dışı, salt okunur)
contentLibrary/{docId}                      global protokol ve eğitim içerikleri (salt okunur)
```

## Temel tipler (packages/domain'de zod ile tanımlanacak)

```ts
type ISODate = string; // 'YYYY-MM-DD', Europe/Istanbul

type LifecycleStage =
  | 'suckling_calf'    // Süt buzağı
  | 'weaned_calf'      // Sütten kesilmiş buzağı
  | 'heifer'           // Düve (gebe değil)
  | 'pregnant_heifer'  // Gebe düve
  | 'young_bull'       // Dana / erkek besi
  | 'lactating_cow'    // Sağmal inek
  | 'dry_cow';         // Kuru dönem (closeUp alt durumu ile)

type ReproStatus =
  | 'not_applicable' | 'too_young' | 'eligible' | 'voluntary_waiting'
  | 'inseminated' | 'pregnant' | 'open_problem';

interface Animal {
  id: string;
  earTag: string;              // TR + 12 hane (TÜRKVET)
  shortTag: string;            // günlük kullanılan son 4 hane
  name?: string;               // "Sarıkız"
  aliases: string[];           // ses için takma adlar
  sex: 'female' | 'male';
  birthDate?: ISODate;
  breed?: string;
  damId?: string; sireInfo?: string;
  active: boolean;             // satılan/ölen = false
  // türetilmiş (kural motoru yazar):
  stage: LifecycleStage;
  closeUp?: boolean;
  repro: ReproStatus;
  lactationNo?: number;
  lastCalvingDate?: ISODate;
  lastInseminationDate?: ISODate;
  expectedCalvingDate?: ISODate;
  withdrawalUntil?: ISODate;   // girilen tedavi kaydından; öneri değil
  group?: string;              // padok/grup
  derivedAt: string;           // kural motoru sürümü + tarih
}

interface DomainEvent {
  id: string;
  type: EventType;
  date: ISODate;
  time?: string;               // 'HH:mm'
  animalIds?: string[];
  equipmentId?: string;
  parcelId?: string; seasonId?: string;
  payload: EventPayload;       // type'a göre ayrışan birleşim (discriminated union)
  source: 'voice' | 'photo' | 'manual' | 'device' | 'import';
  rawInputId?: string;
  photos?: string[];           // Storage: tenants/{t}/events/{eventId}/{n}.jpg
  createdBy: string; createdAt: string;
  voidedAt?: string; voidedBy?: string; replacesEventId?: string;
}
```

## Olay türleri

**Hayvancılık:** `calving`, `heat_observed`, `insemination`, `pregnancy_check`, `abortion`,
`dry_off`, `group_move`, `weaning`, `milk_test`, `herd_milk_total`, `treatment`, `vaccination`,
`hoof_trim`, `body_condition`, `weight`, `colostrum_given`, `death`, `sale`, `purchase`, `note`

**Ekipman:** `maintenance_done`, `breakdown`, `hour_meter`

**Yem:** `feed_purchase`, `feed_stock_count`, `ration_change`

**Bitkisel (crop):** `tillage`, `sowing`, `fertilizing`, `spraying`, `irrigation`, `mowing`,
`harvest`, `service_purchase`

Örnek payload'lar:

```ts
{ type: 'insemination', payload: { bull?: string; strawCode?: string; technician?: string; sexed?: boolean } }
{ type: 'pregnancy_check', payload: { result: 'positive'|'negative'|'uncertain'; method?: 'ultrasound'|'palpation'|'test' } }
{ type: 'milk_session', payload: { milking?: 'morning'|'noon'|'evening'|'day'; measurements: { animalId: string; liters: number }[] } }  // K008, K021
{ type: 'herd_milk_total', payload: { liters: number; milking?: 'morning'|'noon'|'evening'|'day' } }
{ type: 'treatment', payload: { complaint: string; drug?: string; byVet: boolean; milkWithdrawalUntil?: ISODate; meatWithdrawalUntil?: ISODate } }
{ type: 'harvest', payload: { product: string; quantity: number; unit: 'bale'|'ton'|'kg'; feedItemId?: string } }
```

## Görev

```ts
interface Task {
  id: string;
  ruleId: string;             // 'R-REPRO-04' gibi, docs/05 ile eşleşir
  dedupeKey: string;          // ruleId + hedef + döngü; aynı görev iki kez üretilmez
  kind: 'action' | 'watch' | 'info' | 'warning';
  dueDate: ISODate; windowEnd?: ISODate;
  animalId?: string; equipmentId?: string; parcelId?: string; leaseId?: string;
  titleKey: string; params: Record<string, string | number>; // i18n
  protocolRef?: string;
  status: 'open' | 'done' | 'snoozed' | 'dismissed';
  snoozedUntil?: ISODate; closedBy?: string; closedAt?: string;
}
```

## Özet dokümanı (summary/current)

```ts
interface Summary {
  schema: 2;
  version: number;                 // increment(1); kural tam +1 ister (K025)
  updatedAt: string;
  maintainedOn?: ISODate;          // günlük bakımın son günü
  animals: Record<string, CompactAnimal>; // id → {tag?, name?, aliases?, stage, repro, closeUp?, withdrawalUntil?}
  tasks: Record<string, CompactTask>;     // görev kimliği → açık/ertelenmiş görev
  kpi?: { asOf: ISODate; values: Record<string, number | null>; n: Record<string, number> };
  parcels?: { id: string; name: string; aliases: string[] }[];
}
// Sayaçlar, takma ad dizini, işaretler ve "en yakın 50 görev" okuma anında: viewSummary(summary, today)
```

Hayvan dokümanı ayrıca `recent` (olay kimliği → kompakt olay) ve `tasks` (görev kimliği → kopya) haritalarını,
buzağıda `createdByEventId` alanını taşır (K025).

Boyut bütçesi: 300 hayvanlık sürüde < 150 KB. 600 hayvan üstü için `summary/animals-2` gibi
parçalama planı `KARARLAR.md`'ye yazılacak (MVP'de gerekmez).

## İndeksler (başlangıç)

- `events`: (`animalIds` array-contains, `date` desc), (`type`, `date` desc), (`equipmentId`, `date` desc)
- `tasks`: (`status`, `dueDate`)
- `transactions`: (`date` desc), (`category`, `date` desc)

## Yazma deseni

Tek kayıt onayı → tek `writeBatch`:
1. `events/{id}` oluştur
2. Etkilenen `animals/{id}` dokümanlarının türetilmiş alanlarını güncelle
3. Yeni/kapanan `tasks` dokümanları
4. `summary/current` güncelle (version + 1)
5. Gerekirse `stats/{YYYY-MM}` artımlı güncelle

Güvenlik kuralları: `summary` yazılırken `version` tam olarak bir artmalı; istemci `increment(1)` yazar,
böylece çevrimdışı bekleyen yazma reddedilmez ve yeniden deneme gerekmez (K025).
