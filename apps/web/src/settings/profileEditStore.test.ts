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
  const uploadLogo = vi.fn<ProfileService['uploadLogo']>(async () => undefined);
  const deleteLogo = vi.fn<ProfileService['deleteLogo']>(async () => undefined);
  const service: ProfileService = {
    load: async () => doc,
    save,
    uploadLogo,
    deleteLogo,
    logoUrl: async () => 'https://logo.test/l.webp',
  };
  const store = createProfileEditStore({
    service,
    today: () => '2026-12-09',
    saveTimeoutMs: 50,
  });
  return { store, save, uploadLogo, deleteLogo, s: () => store.getState() };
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

  describe('logo', () => {
    const blob = new Blob(['x'], { type: 'image/webp' });

    it('mevcut logonun adresi arka planda yüklenir', async () => {
      const { s } = setup(tenantDoc({ ...OWNER, logoAssetPath: 'tenants/t1/logo' }));
      await s().load('t1');
      await new Promise((r) => setTimeout(r, 0));
      expect(s().logoUrl).toBe('https://logo.test/l.webp');
    });

    it("seçilen logo Kaydet'e kadar yüklenmez; kayıtta önce yüklenir, profil yolu yazılır", async () => {
      const { s, save, uploadLogo } = setup();
      await s().load('t1');
      s().setLogo(blob);
      expect(uploadLogo).not.toHaveBeenCalled();
      await s().review();
      expect(s().phase).toBe('saved');
      expect(uploadLogo).toHaveBeenCalledWith('t1', blob);
      const update = save.mock.calls[0]?.[1] as ProfileUpdate;
      expect(update.profile.logoAssetPath).toBe('tenants/t1/logo');
      expect(uploadLogo.mock.invocationCallOrder[0]).toBeLessThan(
        save.mock.invocationCallOrder[0] ?? 0,
      );
    });

    it('kaldırma: dosya kayıttan sonra silinir, profil yolu temizlenir', async () => {
      const { s, save, deleteLogo } = setup(
        tenantDoc({ ...OWNER, logoAssetPath: 'tenants/t1/logo' }),
      );
      await s().load('t1');
      s().removeLogo();
      expect(s().answers.logoAssetPath).toBeUndefined();
      await s().review();
      const update = save.mock.calls[0]?.[1] as ProfileUpdate;
      expect(update.profile.logoAssetPath).toBeUndefined();
      expect(deleteLogo).toHaveBeenCalledWith('t1');
    });

    it('kayıt başarısızsa dosya silinmez', async () => {
      const { s, deleteLogo } = setup(
        tenantDoc({ ...OWNER, logoAssetPath: 'tenants/t1/logo' }),
        async () => {
          throw new Error('ağ');
        },
      );
      await s().load('t1');
      s().removeLogo();
      await s().review();
      expect(s().phase).toBe('error');
      expect(deleteLogo).not.toHaveBeenCalled();
    });

    it('yükleme başarısızsa profil yazılmaz', async () => {
      const { s, save, uploadLogo } = setup();
      uploadLogo.mockRejectedValueOnce(new Error('izin yok'));
      await s().load('t1');
      s().setLogo(blob);
      await s().review();
      expect(s().phase).toBe('error');
      expect(save).not.toHaveBeenCalled();
    });
  });
});
