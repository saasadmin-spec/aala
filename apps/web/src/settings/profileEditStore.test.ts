import { describe, expect, it, vi } from 'vitest';
import { buildTenant, type OnboardingAnswers, type TenantDoc } from '@suru/domain';
import {
  createProfileEditStore,
  type ProfileService,
  type ProfileUpdate,
} from './profileEditStore';

const OWNER: OnboardingAnswers = {
  farmName: 'Aile Çiftliği',
  activity: 'livestock',
  production: 'dairy',
  milkingsPerDay: 2,
  milkingTimes: ['05:30', '17:30'],
  milkMeasurement: 'mechanical_meter',
  testDayFrequency: 'twice_monthly',
  herdSizeBand: '1-20',
};

const tenantDoc = (answers: OnboardingAnswers = OWNER): TenantDoc =>
  buildTenant({
    uid: 'u1',
    answers,
    consent: { kvkkAccepted: true, textVersion: 'taslak-0', audioStorage: false },
    today: '2026-12-09',
    now: '2026-12-09T11:00:00+03:00',
  }).tenant;

function setup(doc: TenantDoc | null = tenantDoc(), saveImpl?: ProfileService['save']) {
  const save = vi.fn<ProfileService['save']>(saveImpl ?? (async () => undefined));
  const service: ProfileService = { load: async () => doc, save };
  const store = createProfileEditStore({
    service,
    today: () => '2026-12-09',
    saveTimeoutMs: 50,
  });
  return { store, save, s: () => store.getState() };
}

describe('profileEditStore', () => {
  it('yükler ve mevcut cevaplarla başlar', async () => {
    const { s } = setup();
    await s().load('t1');
    expect(s().phase).toBe('editing');
    expect(s().answers.farmName).toBe('Aile Çiftliği');
    expect(s().sections()).toEqual([
      'welcome',
      'activity',
      'production',
      'milking',
      'measurement',
      'herdSize',
    ]);
  });

  it('doküman yoksa yükleme hatası', async () => {
    const { s } = setup(null);
    await s().load('t1');
    expect(s().phase).toBe('error');
    expect(s().error).toBe('settings.profile.loadError');
  });

  it('değişiklik yoksa onay istemeden kaydeder', async () => {
    const { s, save } = setup();
    await s().load('t1');
    s().setAnswers({ farmName: 'Yeni Ad' });
    await s().review();
    expect(s().phase).toBe('saved');
    const update = save.mock.calls[0]?.[1] as ProfileUpdate;
    expect(update.profile.farmName).toBe('Yeni Ad');
  });

  it('mekanik ölçer → sadece tank: değişiklik cümlesi, onaydan sonra kayıt; eski ayarlar korunur', async () => {
    const { s, save } = setup();
    await s().load('t1');
    s().chooseMeasurement('tank_only');
    await s().review();
    expect(s().phase).toBe('confirming');
    expect(s().changes.map((c) => c.key)).toEqual(['change.feature.milkingMode.off']);
    expect(save).not.toHaveBeenCalled();
    await s().confirm();
    expect(s().phase).toBe('saved');
    const update = save.mock.calls[0]?.[1] as ProfileUpdate;
    expect(update.features.milkingMode).toBe(false);
    expect(update.features.milking).toBe(true);
    expect(update.settings.testDayFrequency).toBe('twice_monthly'); // silinmez
  });

  it('vazgeç düzenlemeye döner, yazma yapılmaz', async () => {
    const { s, save } = setup();
    await s().load('t1');
    s().chooseMeasurement('tank_only');
    await s().review();
    s().cancelReview();
    expect(s().phase).toBe('editing');
    expect(save).not.toHaveBeenCalled();
  });

  it('boş çiftlik adı kaydedilemez', async () => {
    const { s } = setup();
    await s().load('t1');
    s().setAnswers({ farmName: '  ' });
    expect(s().canSave()).toBe(false);
    await s().review();
    expect(s().phase).toBe('editing');
  });

  it('modül kapatma: hayvancılık → sadece tarım', async () => {
    const { s } = setup();
    await s().load('t1');
    s().setAnswers({ activity: 'crop' });
    await s().review();
    expect(s().changes.map((c) => c.key)).toContain('change.module.livestock.off');
    expect(s().changes.map((c) => c.key)).toContain('change.module.crop.on');
  });

  it('kayıt hatasında hata anahtarı, yeniden denenebilir', async () => {
    let fail = true;
    const { s, save } = setup(tenantDoc(), async () => {
      if (fail) throw new Error('network');
    });
    await s().load('t1');
    s().setAnswers({ farmName: 'X' });
    await s().review();
    expect(s().phase).toBe('error');
    expect(s().error).toBe('settings.profile.saveError');
    expect(s().canSave()).toBe(true);
    fail = false;
    await s().review();
    expect(s().phase).toBe('saved');
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('çevrimdışı: kayıt zaman aşımına uğrar ve hata gösterir', async () => {
    const { s } = setup(tenantDoc(), () => new Promise<void>(() => undefined));
    await s().load('t1');
    s().setAnswers({ farmName: 'X' });
    await s().review();
    expect(s().phase).toBe('error');
  });
});
