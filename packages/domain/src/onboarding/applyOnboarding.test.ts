import { describe, expect, it } from 'vitest';
import { defaultSettings, SettingsSchema } from '../schemas/settings';
import { TaskDraftSchema } from '../schemas/task';
import {
  OnboardingAnswersSchema,
  type OnboardingAnswers,
  type TenantConfig,
} from '../schemas/onboarding';
import { addDays } from '../date';
import { applyOnboarding } from './applyOnboarding';

const TODAY = '2026-12-09';
const run = (a: OnboardingAnswers, current?: TenantConfig) => applyOnboarding(a, TODAY, current);
const cardIds = (r: ReturnType<typeof run>) =>
  r.setupCards.map((c) => c.titleKey.replace('.title', ''));

const owner: OnboardingAnswers = {
  farmName: 'Aile Çiftliği',
  activity: 'livestock',
  production: 'dairy',
  milkingsPerDay: 2,
  milkingTimes: ['05:30', '17:30'],
  milkMeasurement: 'mechanical_meter',
  herdSizeBand: '1-20',
  feedSupply: 'bought_tmr',
};

describe('applyOnboarding: docs/10 senaryoları', () => {
  it('1. ürün sahibi: sağım modu açık, tarım kapalı, test günü ayda 2, fatura bazlı yem', () => {
    const r = run(owner);
    expect(r.modules).toEqual({ livestock: true, crop: false });
    expect(r.features).toEqual({
      milking: true,
      milkingMode: true,
      fattening: false,
      feedCostFromInvoices: true,
    });
    expect(r.settingsPatch).toMatchObject({
      milkingsPerDay: 2,
      milkingTimes: ['05:30', '17:30'],
      testDayFrequency: 'twice_monthly',
      notificationTime: '06:00',
    });
    expect(r.summaryLines.length).toBeGreaterThanOrEqual(2);
    expect(r.summaryLines.length).toBeLessThanOrEqual(4);
  });

  it('2. karma pilot: tarım açık, sağım modu kapalı, parsel kartı', () => {
    const r = run({
      activity: 'both',
      production: 'dairy',
      milkingsPerDay: 2,
      milkMeasurement: 'tank_only',
      feedSupply: 'own_production',
    });
    expect(r.modules).toEqual({ livestock: true, crop: true });
    expect(r.features.milkingMode).toBe(false);
    expect(r.features.milking).toBe(true);
    expect(r.features.feedCostFromInvoices).toBe(false);
    expect(r.settingsPatch.testDayFrequency).toBeUndefined();
    expect(cardIds(r)).toContain('setup.parcels');
    expect(cardIds(r)).not.toContain('setup.enableCrop');
  });

  it('3. besi: süt özellikleri kapalı, sağım ayarı üretilmez', () => {
    const r = run({ activity: 'livestock', production: 'beef' });
    expect(r.features).toMatchObject({ milking: false, milkingMode: false, fattening: true });
    expect(r.settingsPatch).toEqual({});
    expect(cardIds(r)).not.toContain('setup.milkSales');
  });

  it('4. sadece tarım: hayvancılık kapalı, hayvan soruları eski cevap olsa da yok sayılır', () => {
    const r = run({ activity: 'crop', production: 'dairy', breed: 'Holstein' });
    expect(r.modules).toEqual({ livestock: false, crop: true });
    expect(r.features).toEqual({
      milking: false,
      milkingMode: false,
      fattening: false,
      feedCostFromInvoices: false,
    });
    expect(r.settingsPatch).toEqual({});
    const ids = cardIds(r);
    for (const livestockCard of [
      'setup.feed',
      'setup.breed',
      'setup.insemination',
      'setup.vet',
      'setup.milkSales',
      'setup.history',
    ])
      expect(ids).not.toContain(livestockCard);
    expect(ids).toContain('setup.parcels');
  });

  it('5. hepsi atlandı: güvenli varsayılanlar + tüm kurulum kartları, günde en fazla 1', () => {
    const r = run({});
    expect(r.modules).toEqual({ livestock: true, crop: false });
    expect(r.features.milking).toBe(true);
    expect(r.features.milkingMode).toBe(false);
    expect(r.settingsPatch.milkingTimes).toEqual(['05:30', '17:30']);
    expect(cardIds(r)).toEqual([
      'setup.feed',
      'setup.breed',
      'setup.insemination',
      'setup.vet',
      'setup.equipment',
      'setup.team',
      'setup.milkSales',
      'setup.history',
    ]);
    const days = r.setupCards.map((c) => c.dueDate);
    expect(new Set(days).size).toBe(days.length);
    expect(days[0]).toBe(addDays(TODAY, 1));
    for (const c of r.setupCards) expect(TaskDraftSchema.safeParse(c).success).toBe(true);
  });

  it('6. cevap değişikliği: mekanik → tank; sağım modu gizlenir, veri silme çıktısı yok', () => {
    const first = run(owner);
    const current: TenantConfig = { modules: first.modules, features: first.features };
    const r = run({ ...owner, milkMeasurement: 'tank_only' }, current);
    expect(r.features.milkingMode).toBe(false);
    expect(r.changes).toEqual([{ key: 'change.feature.milkingMode.off', params: {} }]);
    expect(Object.keys(r)).not.toContain('deletions');
  });
});

describe('applyOnboarding: ek kurallar', () => {
  it('aynı girdi → aynı çıktı', () => {
    expect(run(owner)).toEqual(run(owner));
  });
  it('değişiklik yoksa changes boş', () => {
    const r = run(owner);
    expect(run(owner, { modules: r.modules, features: r.features }).changes).toEqual([]);
  });
  it('modül açılıp kapanınca bildirilir', () => {
    const base = run({ activity: 'both' });
    const r = run({ activity: 'livestock' }, { modules: base.modules, features: base.features });
    expect(r.changes).toContainEqual({ key: 'change.module.crop.off', params: {} });
  });
  it('3 sağım: saatler verilirse onlar kullanılır; verilmezse varsayılan', () => {
    const given = run({ milkingTimes: ['04:30', '12:30', '20:30'], milkingsPerDay: 3 });
    expect(given.settingsPatch.milkingTimes).toEqual(['04:30', '12:30', '20:30']);
    expect(given.settingsPatch.notificationTime).toBe('05:00');
    const dflt = run({ milkingsPerDay: 3 });
    expect(dflt.settingsPatch.milkingTimes).toHaveLength(3);
  });
  it('bildirim saati gece yarısını aşarsa 24 saate sarar', () => {
    const r = run({ milkingsPerDay: 2, milkingTimes: ['23:50', '23:55'] });
    expect(r.settingsPatch.notificationTime).toBe('00:20');
  });
  it('ayar yaması varsayılan ayarlarla birleşince geçerli', () => {
    for (const a of [owner, { milkingsPerDay: 3 } as const, {}]) {
      const merged = { ...defaultSettings, ...run(a).settingsPatch };
      expect(SettingsSchema.safeParse(merged).success).toBe(true);
    }
  });
  it('sağım modu açıkken test günü cevabı korunur', () => {
    expect(run({ ...owner, testDayFrequency: 'weekly' }).settingsPatch.testDayFrequency).toBe(
      'weekly',
    );
  });
  it('her sağımda ölçüm seçilebilir ve ayar şemasından geçer', () => {
    const r = run({
      ...owner,
      milkingsPerDay: 3,
      milkingTimes: ['05:00', '13:00', '21:00'],
      testDayFrequency: 'every_milking',
    });
    expect(r.settingsPatch.testDayFrequency).toBe('every_milking');
    expect(SettingsSchema.safeParse({ ...defaultSettings, ...r.settingsPatch }).success).toBe(true);
  });
  it('kendi üretim yem + tarım kapalı → tarım açma kartı', () => {
    const r = run({ activity: 'livestock', feedSupply: 'own_production' });
    expect(cardIds(r)).toContain('setup.enableCrop');
  });
  it('cevaplanan kartlar ve tamamlanan adımlar kartlaşmaz', () => {
    const r = run(
      {
        ...owner,
        breed: 'Holstein',
        inseminationBy: { kind: 'vet', names: [] },
        milkBuyer: 'Süt Birliği',
        equipment: [],
      },
      {
        modules: { livestock: true, crop: false },
        features: {
          milking: true,
          milkingMode: true,
          fattening: false,
          feedCostFromInvoices: true,
        },
        onboarding: { completedSteps: ['setup.vet'], skipped: [] },
      },
    );
    expect(cardIds(r)).toEqual(['setup.team', 'setup.history']);
  });
  it('yoğun günlerde kartlar ertelenerek günde 1 kalır (2. gün çakışması)', () => {
    const r = run({ activity: 'both', feedSupply: 'own_production' });
    const days = r.setupCards.map((c) => c.dueDate);
    expect(new Set(days).size).toBe(days.length);
    expect([...days].sort()).toEqual(days);
  });
  it('ekipman taslakları tekrarsız; other atlanır; bakım planı uydurulmaz', () => {
    const r = run({ equipment: ['milk_tank', 'milk_tank', 'tractor', 'other'] });
    expect(r.equipmentDrafts.map((d) => d.type)).toEqual(['milk_tank', 'tractor']);
    expect(r.equipmentDrafts.every((d) => d.maintenancePlans.length === 0)).toBe(true);
  });
  it('özet satırları en fazla 4', () => {
    expect(
      run({ activity: 'both', milkMeasurement: 'electronic_meter' }).summaryLines.length,
    ).toBeLessThanOrEqual(4);
  });
});

describe('OnboardingAnswersSchema', () => {
  it('boş cevap geçerli', () => {
    expect(OnboardingAnswersSchema.safeParse({}).success).toBe(true);
  });
  it('sağım sayısı ile saat sayısı uyuşmazsa reddedilir', () => {
    expect(
      OnboardingAnswersSchema.safeParse({ milkingsPerDay: 3, milkingTimes: ['05:30', '17:30'] })
        .success,
    ).toBe(false);
  });
  it('bilinmeyen alan ve geçersiz saat reddedilir', () => {
    expect(OnboardingAnswersSchema.safeParse({ foo: 1 }).success).toBe(false);
    expect(OnboardingAnswersSchema.safeParse({ milkingTimes: ['25:00', '17:30'] }).success).toBe(
      false,
    );
  });
});
