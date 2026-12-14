import { describe, expect, it, vi } from 'vitest';
import type { ConsentInput, OnboardingAnswers } from '@suru/domain';
import { createOnboardingStore } from './onboardingStore';

const setup = (result: string | null = 'tenant-1') => {
  const createTenant = vi.fn<(a: OnboardingAnswers, c: ConsentInput) => Promise<string | null>>(
    async () => result,
  );
  const store = createOnboardingStore({ createTenant, today: () => '2026-12-09' });
  return { store, createTenant, s: () => store.getState() };
};

/** Ürün sahibi akışı: tüm adımları cevaplayarak yasal adıma kadar ilerler. */
async function fillOwner(ctx: ReturnType<typeof setup>) {
  const { s } = ctx;
  s().setAnswers({ farmName: 'Aile Çiftliği' });
  await s().next();
  s().setAnswers({ activity: 'livestock' });
  await s().next();
  s().setAnswers({ production: 'dairy' });
  await s().next();
  s().chooseMilkings(2);
  await s().next();
  s().chooseMeasurement('mechanical_meter');
  await s().next();
  s().setAnswers({ herdSizeBand: '1-20' });
  await s().next();
}

describe('onboardingStore: akış', () => {
  it('ürün sahibi senaryosu: adımlar sırayla, ilerleme sayacı doğru', async () => {
    const { s } = setup();
    const answersByStep: Record<string, () => void> = {
      welcome: () => s().setAnswers({ farmName: 'A' }),
      activity: () => s().setAnswers({ activity: 'livestock' }),
      production: () => s().setAnswers({ production: 'dairy' }),
      milking: () => s().chooseMilkings(2),
      measurement: () => s().chooseMeasurement('mechanical_meter'),
      herdSize: () => s().setAnswers({ herdSizeBand: '1-20' }),
    };
    const seen: string[] = [];
    const counters: string[] = [];
    while (s().step !== 'legal') {
      seen.push(s().step);
      const p = s().progress();
      counters.push(`${p.current}/${p.total}`);
      answersByStep[s().step]!();
      await s().next();
    }
    expect(seen).toEqual([
      'welcome',
      'activity',
      'production',
      'milking',
      'measurement',
      'herdSize',
    ]);
    expect(counters).toEqual(['1/7', '2/7', '3/7', '4/7', '5/7', '6/7']);
    expect(s().progress()).toEqual({ current: 7, total: 7 });
  });

  it('cevap yokken "Devam" çalışmaz', async () => {
    const { s } = setup();
    expect(s().canContinue()).toBe(false);
    expect(await s().next()).toBe(false);
    expect(s().step).toBe('welcome');
  });

  it('boşluklardan oluşan çiftlik adı sayılmaz', () => {
    const { s } = setup();
    s().setAnswers({ farmName: '   ' });
    expect(s().canContinue()).toBe(false);
  });

  it('besi seçilince sağım adımları atlanır ve toplam değişir', async () => {
    const { s } = setup();
    s().setAnswers({ farmName: 'A', activity: 'livestock' });
    await s().next();
    await s().next();
    expect(s().step).toBe('production');
    s().setAnswers({ production: 'beef' });
    expect(s().progress().total).toBe(5);
    await s().next();
    expect(s().step).toBe('herdSize');
  });

  it('sadece tarım: hayvan adımları yok, arazi adımı var', async () => {
    const { s } = setup();
    s().setAnswers({ farmName: 'A', activity: 'crop' });
    await s().next();
    await s().next();
    expect(s().step).toBe('parcels');
    expect(s().canContinue()).toBe(false);
    s().setAnswers({ parcelCountBand: '1-5', landTenure: 'leased' });
    await s().next();
    expect(s().step).toBe('legal');
  });

  it('geri dönünce cevaplar korunur; cevap değişince akış güncellenir', async () => {
    const { s } = setup();
    s().setAnswers({ farmName: 'A', activity: 'livestock' });
    await s().next();
    await s().next();
    s().setAnswers({ production: 'dairy' });
    s().back();
    expect(s().step).toBe('activity');
    expect(s().answers).toMatchObject({ activity: 'livestock', production: 'dairy' });
    s().back();
    s().back(); // ilk adımda geri yok
    expect(s().step).toBe('welcome');
  });

  it('sağım sayısı seçilince saatler varsayılanla dolar; aynı sayı yeniden seçilirse saatler korunur', () => {
    const { s } = setup();
    s().chooseMilkings(2);
    expect(s().answers).toMatchObject({ milkingsPerDay: 2, milkingTimes: ['05:30', '17:30'] });
    s().setAnswers({ milkingTimes: ['06:00', '18:00'] });
    s().chooseMilkings(2);
    expect(s().answers.milkingTimes).toEqual(['06:00', '18:00']);
    s().chooseMilkings(3);
    expect(s().answers.milkingTimes).toHaveLength(3);
  });

  it('ölçer seçilince test günü ayda 2 gelir; ölçer yoksa temizlenir; seçilmiş sıklık korunur', () => {
    const { s } = setup();
    s().chooseMeasurement('electronic_meter');
    expect(s().answers).toMatchObject({
      milkMeasurement: 'electronic_meter',
      testDayFrequency: 'twice_monthly',
    });
    s().setAnswers({ testDayFrequency: 'every_milking' });
    s().chooseMeasurement('mechanical_meter');
    expect(s().answers.testDayFrequency).toBe('every_milking');
    s().chooseMeasurement('tank_only');
    expect(s().answers).toEqual({ milkMeasurement: 'tank_only' });
  });
});

describe('onboardingStore: atlama', () => {
  it('atlanan adımın cevapları temizlenir ve sonraki adıma geçilir', async () => {
    const { s } = setup();
    s().setAnswers({ farmName: 'A' });
    await s().next();
    s().skip();
    expect(s().step).toBe('production');
    expect(s().answers.activity).toBeUndefined();
    s().setAnswers({ production: 'dairy' });
    s().skip();
    expect(s().answers.production).toBeUndefined();
    expect(s().step).toBe('milking');
  });
  it('yasal adım atlanamaz', async () => {
    const ctx = setup();
    await fillOwner(ctx);
    expect(ctx.s().step).toBe('legal');
    expect(ctx.s().canSkip()).toBe(false);
    ctx.s().skip();
    expect(ctx.s().step).toBe('legal');
  });
  it('hepsi atlanırsa yasal adıma ulaşılır ve cevaplar boştur', async () => {
    const { s } = setup();
    for (let i = 0; i < 20 && s().step !== 'legal'; i++) s().skip();
    expect(s().step).toBe('legal');
    expect(s().answers).toEqual({});
  });
});

describe('onboardingStore: gönderim', () => {
  it('KVKK onaylanmadan gönderilmez', async () => {
    const ctx = setup();
    await fillOwner(ctx);
    expect(ctx.s().canContinue()).toBe(false);
    expect(await ctx.s().next()).toBe(false);
    expect(ctx.createTenant).not.toHaveBeenCalled();
  });

  it('başarıda rıza ve cevaplarla gönderir, özeti üretir ve özet adımına geçer', async () => {
    const ctx = setup();
    await fillOwner(ctx);
    ctx.s().setKvkkAccepted(true);
    expect(await ctx.s().next()).toBe(true);
    expect(ctx.createTenant).toHaveBeenCalledOnce();
    const [answers, consent] = ctx.createTenant.mock.calls[0]!;
    expect(answers).toMatchObject({
      farmName: 'Aile Çiftliği',
      milkMeasurement: 'mechanical_meter',
      herdSizeBand: '1-20',
    });
    expect(consent).toEqual({ kvkkAccepted: true, textVersion: 'taslak-0', audioStorage: false });
    expect(ctx.s()).toMatchObject({ step: 'summary', tenantId: 'tenant-1', submitting: false });
    expect(ctx.s().summaryLines.length).toBeGreaterThanOrEqual(2);
    expect(ctx.s().progress()).toEqual({ current: 7, total: 7 });
  });

  it('ses saklama ayrı seçimdir ve varsayılan kapalıdır', async () => {
    const ctx = setup();
    await fillOwner(ctx);
    ctx.s().setKvkkAccepted(true);
    ctx.s().setAudioStorage(true);
    await ctx.s().next();
    expect(ctx.createTenant.mock.calls[0]![1].audioStorage).toBe(true);
  });

  it('hatada (çevrimdışı vb.) yasal adımda kalır, cevaplar ve onay korunur, tekrar denenebilir', async () => {
    const ctx = setup(null);
    await fillOwner(ctx);
    ctx.s().setKvkkAccepted(true);
    expect(await ctx.s().next()).toBe(false);
    expect(ctx.s()).toMatchObject({
      step: 'legal',
      submitting: false,
      tenantId: null,
      kvkkAccepted: true,
    });
    expect(ctx.s().answers.farmName).toBe('Aile Çiftliği');
    expect(ctx.s().canContinue()).toBe(true);
  });

  it('gönderim sürerken tekrar gönderilemez ve geri dönülemez', async () => {
    let release: (v: string | null) => void = () => {};
    const createTenant = vi.fn(() => new Promise<string | null>((r) => (release = r)));
    const store = createOnboardingStore({ createTenant, today: () => '2026-12-09' });
    const s = () => store.getState();
    s().setAnswers({ farmName: 'A' });
    for (let i = 0; i < 20 && s().step !== 'legal'; i++) s().skip();
    s().setKvkkAccepted(true);
    const first = s().next();
    expect(s().submitting).toBe(true);
    expect(await s().next()).toBe(false);
    s().back();
    expect(s().step).toBe('legal');
    release('t');
    await first;
    expect(createTenant).toHaveBeenCalledOnce();
  });

  it('işletme oluştuktan sonra geri dönülemez', async () => {
    const ctx = setup();
    await fillOwner(ctx);
    ctx.s().setKvkkAccepted(true);
    await ctx.s().next();
    ctx.s().back();
    expect(ctx.s().step).toBe('summary');
  });

  it('hepsi atlanmış işletme de kurulur ve özet boş olmaz', async () => {
    const ctx = setup();
    for (let i = 0; i < 20 && ctx.s().step !== 'legal'; i++) ctx.s().skip();
    ctx.s().setKvkkAccepted(true);
    await ctx.s().next();
    expect(ctx.s().step).toBe('summary');
    expect(ctx.s().summaryLines.length).toBeGreaterThan(0);
  });
});
