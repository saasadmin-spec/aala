/**
 * Karma işletme fikstürü (hayvancılık + bitkisel üretim): 6 hayvan, 2 parsel (1 mülk, 1 icar), 1 kira sözleşmesi,
 * 1 aktif silaj mısırı sezonu, tarla olayları ve maliyetleri. UYDURMA VERİ; karma pilot işletme verisiyle değiştirilecek.
 * Bugün sabit: 2026-10-15.
 */
import type { AnimalIdentity, DomainEvent, FeedItem, ISODate, Lease, Parcel, Season, Transaction } from '@suru/domain';
import { EventLog, makeAnimal, relativeDates, type ExpectedState } from './builders';

export const HERD_MIXED_TODAY: ISODate = '2026-10-15';
const d = relativeDates(HERD_MIXED_TODAY);

export const herdMixedAnimals: AnimalIdentity[] = [
  makeAnimal({ slug: 'a-kina', shortNo: 2001, name: 'Kına', sex: 'female', birthDate: '2020-03-01', group: 'Sağmal' }),
  makeAnimal({ slug: 'a-gelin', shortNo: 2002, name: 'Gelin', sex: 'female', birthDate: '2021-04-01', group: 'Sağmal' }),
  makeAnimal({ slug: 'a-dolunay', shortNo: 2003, name: 'Dolunay', sex: 'female', birthDate: '2021-06-01', group: 'Sağmal' }),
  makeAnimal({ slug: 'a-sultan', shortNo: 2004, name: 'Sultan', sex: 'female', birthDate: '2022-01-01', group: 'Sağmal' }),
  makeAnimal({ slug: 'a-yonca', shortNo: 2005, name: 'Yonca', sex: 'female', birthDate: '2020-08-01', group: 'Yakın kuru' }),
  makeAnimal({ slug: 'a-arpa', shortNo: 2006, name: 'Arpa', sex: 'female', birthDate: '2025-05-01', group: 'Düve' }),
];

export const herdMixedParcels: Parcel[] = [
  { id: 'p-dere', name: 'Dere kenarı', aliases: ['Dere', 'Dere kenarındaki tarla'], areaDecare: 40, ownership: 'owned', active: true },
  { id: 'p-kuzey', name: 'Kuzey tarla', aliases: ['Kuzey', 'Kuzeydeki'], areaDecare: 60, ownership: 'leased', active: true },
];

export const herdMixedLeases: Lease[] = [
  {
    id: 'l-kuzey',
    parcelIds: ['p-kuzey'],
    lessor: 'Hasan Abi',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    amount: 150,
    currency: 'TRY',
    unit: 'per_decare',
    payments: [
      { dueDate: '2026-03-01', amount: 4500, paidTxId: 't-kira-1' },
      { dueDate: '2026-11-01', amount: 4500 },
    ],
  },
];

export const herdMixedSeasons: Season[] = [
  { id: 's-dere-2026', parcelId: 'p-dere', year: 2026, crop: 'silage_corn', sowingDate: '2026-05-05', areaDecare: 40, status: 'harvested' },
  { id: 's-kuzey-2026', parcelId: 'p-kuzey', year: 2026, crop: 'alfalfa', areaDecare: 60, status: 'active' },
];

export const herdMixedFeedItems: FeedItem[] = [
  { id: 'f-silaj', name: 'Mısır silajı (kendi üretim)', kind: 'roughage', unit: 'ton', origin: 'own', stockQuantity: 220, unitCost: 1400, dryMatterPct: 32 },
  { id: 'f-tmr', name: 'TMR (hazır)', kind: 'tmr', unit: 'ton', origin: 'purchased', stockQuantity: 6, unitCost: 9800 },
];

const log = new EventLog();
const on = (...ids: string[]) => ({ animalIds: ids });
const calf = (slug: string) => ({ calves: [{ sex: 'female' as const, tempId: `tmp-${slug}`, stillborn: false }] });

// Hayvancılık
for (const [slug, calving, insem] of [['a-kina', -120, -60], ['a-gelin', -150, -90], ['a-dolunay', -90, -30], ['a-sultan', -200, -140]] as const) {
  log.add('calving', d(calving), calf(slug), on(slug));
  log.add('insemination', d(insem), { bull: 'Boğa A' }, on(slug));
}
log.add('calving', d(-330), calf('a-yonca'), on('a-yonca'));
log.add('insemination', d(-259), { bull: 'Boğa A' }, on('a-yonca'));
log.add('pregnancy_check', d(-227), { result: 'positive', method: 'ultrasound' }, on('a-yonca'));
log.add('dry_off', d(-19), {}, on('a-yonca'));

// Tarla: Dere kenarı silaj mısırı (mülk) — ekim, gübre, ilaçlama, hasat; maliyet transaction'larda.
log.add('sowing', '2026-05-05', { crop: 'silage_corn', areaDecare: 40 }, { parcelId: 'p-dere', seasonId: 's-dere-2026' });
log.add('fertilizing', '2026-05-20', { product: 'üre', quantity: 12, unit: 'bag' }, { parcelId: 'p-dere', seasonId: 's-dere-2026' });
log.add('spraying', '2026-07-01', { product: 'herbisit (örnek)', preHarvestIntervalDays: 30 }, { parcelId: 'p-dere', seasonId: 's-dere-2026' });
log.add('service_purchase', '2026-05-04', { service: 'mibzer kirası', transactionId: 't-mibzer' }, { parcelId: 'p-dere', seasonId: 's-dere-2026' });
log.add('harvest', '2026-09-10', { product: 'silaj mısırı', quantity: 220, unit: 'ton', feedItemId: 'f-silaj' }, { parcelId: 'p-dere', seasonId: 's-dere-2026' });
// Kuzey tarla (icar): yonca biçimi.
log.add('mowing', '2026-06-10', { cutNo: 1 }, { parcelId: 'p-kuzey', seasonId: 's-kuzey-2026' });
log.add('harvest', '2026-06-12', { product: 'yonca', quantity: 180, unit: 'bale' }, { parcelId: 'p-kuzey', seasonId: 's-kuzey-2026' });

export const herdMixedEvents: DomainEvent[] = log.events;

const base = { currency: 'TRY' as const, createdBy: 'u-owner', source: 'manual' as const };
export const herdMixedTransactions: Transaction[] = [
  { ...base, id: 't-mibzer', date: '2026-05-04', createdAt: '2026-05-04T08:00:00+03:00', direction: 'expense', category: 'rent', amount: 2000, description: 'Mibzer kirası (Hasan Abi)', parcelId: 'p-dere', seasonId: 's-dere-2026' },
  { ...base, id: 't-kira-1', date: '2026-03-01', createdAt: '2026-03-01T08:00:00+03:00', direction: 'expense', category: 'rent', amount: 4500, description: 'Kuzey tarla kira taksiti', parcelId: 'p-kuzey' },
  { ...base, id: 't-tmr-1', date: '2026-10-01', createdAt: '2026-10-01T08:00:00+03:00', direction: 'expense', category: 'feed', amount: 58800, vatAmount: 5345, description: 'TMR, 6 ton', feedItemId: 'f-tmr', source: 'photo' },
];

export const herdMixedExpected: Record<string, ExpectedState> = {
  'a-kina': { stage: 'lactating_cow', repro: 'inseminated' },
  'a-gelin': { stage: 'lactating_cow', repro: 'inseminated' },
  'a-dolunay': { stage: 'lactating_cow', repro: 'inseminated' },
  'a-sultan': { stage: 'lactating_cow', repro: 'inseminated' },
  'a-yonca': { stage: 'dry_cow', closeUp: false, repro: 'pregnant' },
  'a-arpa': { stage: 'heifer', repro: 'too_young' },
};

export const herdMixed = {
  today: HERD_MIXED_TODAY,
  animals: herdMixedAnimals,
  events: herdMixedEvents,
  parcels: herdMixedParcels,
  leases: herdMixedLeases,
  seasons: herdMixedSeasons,
  feedItems: herdMixedFeedItems,
  transactions: herdMixedTransactions,
  expected: herdMixedExpected,
} as const;
