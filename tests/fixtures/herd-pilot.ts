/**
 * ⚠️ UYDURMA VERİ: Ürün sahibi gerçek sürü verileriyle değiştirecek (küpe, isim/takma ad, doğum, son doğum, tohumlama, gebelik).
 * Kompozisyon gerçektir (20 baş): 8 sağmal inek, 3 yakın kuru dönem inek, 2 gebe düve, 3 boş düve, 3 sütten kesilmiş dişi buzağı,
 * 1 sütten kesilmiş erkek buzağı. İsimler ve senaryolar `utterances/ornek-set.json` ile tutarlıdır
 * (Sarıkız, Benekli, Pamuk, "312" numaralı inek, 'Sarı' takma adı çakışması, mastitis tedavisi).
 *
 * Bugün sabit: 2026-10-15. Kural değişikliklerinde Faz 03 anlık görüntü testi bu fikstürle çalışır.
 */
import type { AnimalIdentity, DomainEvent, ISODate } from '@suru/domain';
import { EventLog, makeAnimal, relativeDates, type ExpectedState } from './builders';

export const HERD_PILOT_TODAY: ISODate = '2026-10-15';
const d = relativeDates(HERD_PILOT_TODAY);

const A = {
  sarikiz: makeAnimal({ slug: 'sarikiz', shortNo: 101, name: 'Sarıkız', aliases: ['Sarıkız', 'Sarı', 'Sarı kız'], sex: 'female', birthDate: '2021-04-12', breed: 'Holstein', group: 'Sağmal' }),
  benekli: makeAnimal({ slug: 'benekli', shortNo: 147, name: 'Benekli', sex: 'female', birthDate: '2020-05-03', breed: 'Holstein', group: 'Sağmal' }),
  pamuk: makeAnimal({ slug: 'pamuk', shortNo: 203, name: 'Pamuk', sex: 'female', birthDate: '2020-09-18', breed: 'Holstein', group: 'Sağmal' }),
  karagoz: makeAnimal({ slug: 'karagoz', shortNo: 312, name: 'Karagöz', sex: 'female', birthDate: '2019-03-21', breed: 'Holstein', group: 'Sağmal' }),
  gul: makeAnimal({ slug: 'gul', shortNo: 258, name: 'Gül', sex: 'female', birthDate: '2021-11-02', breed: 'Holstein', group: 'Sağmal' }),
  findik: makeAnimal({ slug: 'findik', shortNo: 415, name: 'Fındık', aliases: ['Fındık', 'Sarı'], sex: 'female', birthDate: '2022-02-14', breed: 'Holstein', group: 'Sağmal' }),
  lale: makeAnimal({ slug: 'lale', shortNo: 519, name: 'Lale', sex: 'female', birthDate: '2022-06-30', breed: 'Holstein', group: 'Sağmal' }),
  boncuk: makeAnimal({ slug: 'boncuk', shortNo: 622, name: 'Boncuk', sex: 'female', birthDate: '2022-09-09', breed: 'Holstein', group: 'Sağmal' }),
  zeytin: makeAnimal({ slug: 'zeytin', shortNo: 701, name: 'Zeytin', sex: 'female', birthDate: '2020-12-05', breed: 'Holstein', group: 'Yakın kuru' }),
  papatya: makeAnimal({ slug: 'papatya', shortNo: 702, name: 'Papatya', sex: 'female', birthDate: '2021-07-19', breed: 'Holstein', group: 'Yakın kuru' }),
  nazli: makeAnimal({ slug: 'nazli', shortNo: 703, name: 'Nazlı', sex: 'female', birthDate: '2022-01-25', breed: 'Holstein', group: 'Yakın kuru' }),
  cicek: makeAnimal({ slug: 'cicek', shortNo: 801, name: 'Çiçek', sex: 'female', birthDate: '2024-09-10', breed: 'Holstein', group: 'Düve' }),
  bahar: makeAnimal({ slug: 'bahar', shortNo: 802, name: 'Bahar', sex: 'female', birthDate: '2024-11-20', breed: 'Holstein', group: 'Düve' }),
  duru: makeAnimal({ slug: 'duru', shortNo: 803, name: 'Duru', sex: 'female', birthDate: '2025-02-10', breed: 'Holstein', group: 'Düve' }),
  mercan: makeAnimal({ slug: 'mercan', shortNo: 804, name: 'Mercan', sex: 'female', birthDate: '2025-04-05', breed: 'Holstein', group: 'Düve' }),
  yildiz: makeAnimal({ slug: 'yildiz', shortNo: 805, name: 'Yıldız', sex: 'female', birthDate: '2025-08-20', breed: 'Holstein', group: 'Düve' }),
  minik: makeAnimal({ slug: 'minik', shortNo: 901, name: 'Minik', sex: 'female', birthDate: d(-120), breed: 'Holstein', damId: 'findik', group: 'Buzağı' }),
  seker: makeAnimal({ slug: 'seker', shortNo: 902, name: 'Şeker', sex: 'female', birthDate: d(-150), breed: 'Holstein', damId: 'lale', group: 'Buzağı' }),
  ceylan: makeAnimal({ slug: 'ceylan', shortNo: 903, name: 'Ceylan', sex: 'female', birthDate: d(-170), breed: 'Holstein', damId: 'boncuk', group: 'Buzağı' }),
  aslan: makeAnimal({ slug: 'aslan', shortNo: 904, name: 'Aslan', sex: 'male', birthDate: d(-95), breed: 'Holstein', damId: 'gul', group: 'Buzağı' }),
};

const log = new EventLog();
const on = (...ids: string[]) => ({ animalIds: ids });
/** Satılan veya elde tutulmayan buzağı için geçici kimlik. */
const sold = (slug: string, sex: 'female' | 'male' = 'female') => ({ calves: [{ sex, tempId: `tmp-${slug}`, stillborn: false }] });
const kept = (a: { earTag: string }, sex: 'female' | 'male') => ({ calves: [{ sex, earTag: a.earTag, stillborn: false }] });

// ── Sağmal inekler ──────────────────────────────────────────────────────────
// Sarıkız: doğum 75 gün önce, kızgınlık henüz görülmedi ("Sarıkız bugün kızgınlık gösterdi" yeni kayıt olur).
log.add('calving', d(-75), sold('sarikiz'), on('sarikiz'));
// Benekli ve Pamuk: gebe, kuruya ayırma zamanı yaklaştı/geldi ("Benekliyle Pamuğu dün kuruya ayırdık").
log.add('calving', d(-292), sold('benekli', 'male'), on('benekli'));
log.add('insemination', d(-222), { bull: 'Boğa A' }, on('benekli'));
log.add('pregnancy_check', d(-190), { result: 'positive', method: 'ultrasound' }, on('benekli'));
log.add('calving', d(-291), sold('pamuk'), on('pamuk'));
log.add('insemination', d(-221), { bull: 'Boğa A' }, on('pamuk'));
log.add('pregnancy_check', d(-189), { result: 'positive', method: 'ultrasound' }, on('pamuk'));
// Karagöz ("312"): üç negatif tohumlama + mastitis tedavisi, süt arınması sürüyor.
log.add('calving', d(-310), sold('karagoz'), on('karagoz'));
for (const [insem, check] of [[-250, -218], [-205, -173], [-160, -128]] as const) {
  log.add('insemination', d(insem), { bull: 'Boğa B' }, on('karagoz'));
  log.add('pregnancy_check', d(check), { result: 'negative', method: 'ultrasound' }, on('karagoz'));
}
log.add('treatment', d(-3), { complaint: 'mastitis', byVet: true, milkWithdrawalUntil: d(4) }, on('karagoz'));
// Gül: doğurdu (erkek buzağı Aslan), gebe.
log.add('calving', d(-95), kept(A.aslan, 'male'), on('gul'));
log.add('insemination', d(-40), { bull: 'Boğa C' }, on('gul'));
log.add('pregnancy_check', d(-8), { result: 'positive', method: 'ultrasound' }, on('gul'));
// Fındık ('Sarı' takma adı Sarıkız ile çakışır): doğurdu (Minik), gebe.
log.add('calving', d(-120), kept(A.minik, 'female'), on('findik'));
log.add('insemination', d(-60), { bull: 'Boğa C' }, on('findik'));
log.add('pregnancy_check', d(-28), { result: 'positive', method: 'ultrasound' }, on('findik'));
// Lale: doğurdu (Şeker), kızgınlık hiç görülmedi → R-REPRO-03 uyarısı.
log.add('calving', d(-150), kept(A.seker, 'female'), on('lale'));
// Boncuk: doğurdu (Ceylan), ilk kızgınlık 12 gün önce görüldü, tohumlanmadı.
log.add('calving', d(-170), kept(A.ceylan, 'female'), on('boncuk'));
log.add('heat_observed', d(-12), {}, on('boncuk'));

// ── Yakın kuru dönem inekler (beklenen doğum bugünden +10, +18, +21 gün) ───
for (const [slug, expected] of [['zeytin', 10], ['papatya', 18], ['nazli', 21]] as const) {
  const insem = expected - 280;
  log.add('calving', d(insem - 70), sold(`${slug}-onceki`), on(slug));
  log.add('insemination', d(insem), { bull: 'Boğa A' }, on(slug));
  log.add('pregnancy_check', d(insem + 32), { result: 'positive', method: 'ultrasound' }, on(slug));
  log.add('dry_off', d(expected - 60), {}, on(slug));
}

// ── Gebe düveler ────────────────────────────────────────────────────────────
log.add('insemination', d(-150), { bull: 'Boğa D', sexed: true }, on('cicek'));
log.add('pregnancy_check', d(-118), { result: 'positive', method: 'ultrasound' }, on('cicek'));
log.add('insemination', d(-120), { bull: 'Boğa D', sexed: true }, on('bahar'));
log.add('pregnancy_check', d(-88), { result: 'positive', method: 'ultrasound' }, on('bahar'));

// ── Boş düveler ─────────────────────────────────────────────────────────────
// Duru: 20 aylık, uygun, henüz kızgınlık yok. Mercan: 12 gün önce tohumlandı. Yıldız: 14 ayını 5 gün sonra dolduruyor.
log.add('insemination', d(-12), { bull: 'Boğa D', sexed: true }, on('mercan'));

// ── Sütten kesilmiş buzağılar (kesme 60. günde) ────────────────────────────
for (const [slug, age] of [['minik', 120], ['seker', 150], ['ceylan', 170], ['aslan', 95]] as const) {
  log.add('weaning', d(-age + 60), {}, on(slug));
}

export const herdPilotAnimals: AnimalIdentity[] = Object.values(A);
export const herdPilotEvents: DomainEvent[] = log.events;

/** Bugün (2026-10-15) için beklenen türetilmiş durum; Faz 03 testlerinde doğrulanır. */
export const herdPilotExpected: Record<string, ExpectedState> = {
  sarikiz: { stage: 'lactating_cow', repro: 'eligible' },
  benekli: { stage: 'lactating_cow', repro: 'pregnant' },
  pamuk: { stage: 'lactating_cow', repro: 'pregnant' },
  karagoz: { stage: 'lactating_cow', repro: 'open_problem' },
  gul: { stage: 'lactating_cow', repro: 'pregnant' },
  findik: { stage: 'lactating_cow', repro: 'pregnant' },
  lale: { stage: 'lactating_cow', repro: 'eligible' },
  boncuk: { stage: 'lactating_cow', repro: 'eligible' },
  zeytin: { stage: 'dry_cow', closeUp: true, repro: 'pregnant' },
  papatya: { stage: 'dry_cow', closeUp: true, repro: 'pregnant' },
  nazli: { stage: 'dry_cow', closeUp: true, repro: 'pregnant' },
  cicek: { stage: 'pregnant_heifer', repro: 'pregnant' },
  bahar: { stage: 'pregnant_heifer', repro: 'pregnant' },
  duru: { stage: 'heifer', repro: 'eligible' },
  mercan: { stage: 'heifer', repro: 'inseminated' },
  yildiz: { stage: 'heifer', repro: 'too_young' },
  minik: { stage: 'weaned_calf', repro: 'too_young' },
  seker: { stage: 'weaned_calf', repro: 'too_young' },
  ceylan: { stage: 'weaned_calf', repro: 'too_young' },
  aslan: { stage: 'weaned_calf', repro: 'not_applicable' },
};

export const herdPilot = {
  today: HERD_PILOT_TODAY,
  animals: herdPilotAnimals,
  events: herdPilotEvents,
  expected: herdPilotExpected,
} as const;
