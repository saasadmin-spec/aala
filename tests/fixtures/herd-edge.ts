/**
 * Sentetik uç durum fikstürü (gerçek işletmeyi temsil etmez). `herd-pilot`'ta bulunmayan durumları kapsar:
 * süt buzağısı, yakın kuru olmayan kuru dönem, dana, ikiz, ölü doğum, yavru atma, belirsiz gebelik muayenesi, doğal aşım,
 * et arınması, satılmış hayvan, iptal edilmiş + düzeltilmiş olay.
 * Bugün sabit: 2026-10-15.
 */
import type { AnimalIdentity, DomainEvent, ISODate } from '@suru/domain';
import { EventLog, makeAnimal, relativeDates, type ExpectedState } from './builders';

export const HERD_EDGE_TODAY: ISODate = '2026-10-15';
const d = relativeDates(HERD_EDGE_TODAY);

const A = {
  ela: makeAnimal({ slug: 'ela', shortNo: 1001, name: 'Ela', sex: 'female', birthDate: d(-20), damId: 'cifte' }),
  hatice: makeAnimal({ slug: 'hatice', shortNo: 1002, name: 'Hatice', sex: 'female', birthDate: '2020-01-10' }),
  kara: makeAnimal({ slug: 'kara', shortNo: 1003, name: 'Kara', sex: 'male', birthDate: d(-300) }),
  cifte: makeAnimal({ slug: 'cifte', shortNo: 1004, name: 'Çifte', sex: 'female', birthDate: '2021-03-03' }),
  sessiz: makeAnimal({ slug: 'sessiz', shortNo: 1005, name: 'Sessiz', sex: 'female', birthDate: '2021-05-05' }),
  meltem: makeAnimal({ slug: 'meltem', shortNo: 1006, name: 'Meltem', sex: 'female', birthDate: '2021-08-08' }),
  belirsiz: makeAnimal({ slug: 'belirsiz', shortNo: 1007, name: 'Belirsiz', sex: 'female', birthDate: '2022-02-02' }),
  bogali: makeAnimal({ slug: 'bogali', shortNo: 1008, name: 'Boğalı', sex: 'female', birthDate: '2025-06-01' }),
  etli: makeAnimal({ slug: 'etli', shortNo: 1009, name: 'Etli', sex: 'female', birthDate: '2020-11-11' }),
  satilik: makeAnimal({ slug: 'satilik', shortNo: 1010, name: 'Satılık', sex: 'female', birthDate: '2019-09-09', active: false }),
  hata: makeAnimal({ slug: 'hata', shortNo: 1011, name: 'Hata', sex: 'female', birthDate: '2021-01-01' }),
};

const log = new EventLog();
const on = (...ids: string[]) => ({ animalIds: ids });

// Süt buzağısı Ela: ikiz doğumun sağ kalanı (annesi Çifte), sütten kesilmemiş.
log.add('calving', d(-20), { calves: [{ sex: 'female', earTag: A.ela.earTag, stillborn: false }, { sex: 'male', tempId: 'tmp-cifte-ikiz', stillborn: false }] }, on('cifte'));
// Hatice: kuruya 10 gün önce ayrıldı, beklenen doğum +50 gün (yakın kuru değil).
log.add('calving', d(-300), { calves: [{ sex: 'female', tempId: 'tmp-hatice', stillborn: false }] }, on('hatice'));
log.add('insemination', d(-230), { bull: 'Boğa A' }, on('hatice'));
log.add('pregnancy_check', d(-198), { result: 'positive', method: 'ultrasound' }, on('hatice'));
log.add('dry_off', d(-10), {}, on('hatice'));
// Sessiz: ölü doğum.
log.add('calving', d(-20), { calves: [{ sex: 'male', stillborn: true }] }, on('sessiz'));
// Meltem: gebe iken yavru attı.
log.add('insemination', d(-100), { bull: 'Boğa B' }, on('meltem'));
log.add('pregnancy_check', d(-68), { result: 'positive', method: 'palpation' }, on('meltem'));
log.add('abortion', d(-20), {}, on('meltem'));
// Belirsiz: gebelik muayenesi belirsiz çıktı.
log.add('calving', d(-90), { calves: [{ sex: 'female', tempId: 'tmp-belirsiz', stillborn: false }] }, on('belirsiz'));
log.add('insemination', d(-35), { bull: 'Boğa B' }, on('belirsiz'));
log.add('pregnancy_check', d(-3), { result: 'uncertain', method: 'ultrasound' }, on('belirsiz'));
// Boğalı: düve, doğal aşım.
log.add('natural_service', d(-60), { bull: 'Karabaş' }, on('bogali'));
// Etli: et arınması 20 gün sonra bitiyor (süt arınması yok).
log.add('calving', d(-200), { calves: [{ sex: 'female', tempId: 'tmp-etli', stillborn: false }] }, on('etli'));
log.add('treatment', d(-2), { complaint: 'topallık', byVet: true, meatWithdrawalUntil: d(20) }, on('etli'));
// Satılık: satıldı, pasif.
log.add('sale', d(-5), { buyer: 'Hasan' }, on('satilik'));
// Hata: yanlış girilen tohumlama iptal edildi, düzeltilmiş olay yeni kayıt.
log.add('calving', d(-100), { calves: [{ sex: 'female', tempId: 'tmp-hata', stillborn: false }] }, on('hata'));
log.add('insemination', d(-3), { bull: 'Boğa A' }, on('hata'), { id: 'ev-void', voidedAt: `${d(-2)}T09:00:00+03:00`, voidedBy: 'u-owner' });
log.add('insemination', d(-2), { bull: 'Boğa A' }, on('hata'), { id: 'ev-fix', replacesEventId: 'ev-void' });

export const herdEdgeAnimals: AnimalIdentity[] = Object.values(A);
export const herdEdgeEvents: DomainEvent[] = log.events;

export const herdEdgeExpected: Record<string, ExpectedState> = {
  ela: { stage: 'suckling_calf', repro: 'too_young' },
  hatice: { stage: 'dry_cow', closeUp: false, repro: 'pregnant' },
  kara: { stage: 'young_bull', repro: 'not_applicable' },
  cifte: { stage: 'lactating_cow', repro: 'voluntary_waiting' },
  sessiz: { stage: 'lactating_cow', repro: 'voluntary_waiting' },
  meltem: { stage: 'lactating_cow', repro: 'eligible' }, // TODO(uzman): yavru atma sonrası laktasyon durumu kullanıcıya sorulur (R-REPRO-08)
  belirsiz: { stage: 'lactating_cow', repro: 'inseminated' },
  bogali: { stage: 'heifer', repro: 'inseminated' },
  etli: { stage: 'lactating_cow', repro: 'eligible' },
  satilik: { stage: 'lactating_cow', repro: 'eligible' },
  hata: { stage: 'lactating_cow', repro: 'inseminated' },
};

export const herdEdge = {
  today: HERD_EDGE_TODAY,
  animals: herdEdgeAnimals,
  events: herdEdgeEvents,
  expected: herdEdgeExpected,
} as const;
