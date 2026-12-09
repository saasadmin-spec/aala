import { describe, expect, it } from 'vitest';
import type { OnboardingAnswers } from '../schemas/onboarding';
import { deriveScope } from './scope';
import { countedSteps, getOnboardingSteps, nextStep, previousStep, stepProgress } from './steps';

const FULL = [
  'welcome',
  'activity',
  'production',
  'milking',
  'measurement',
  'herdSize',
  'legal',
  'summary',
];

describe('getOnboardingSteps (docs/10 koşulları)', () => {
  it('cevap yok: güvenli varsayılan = hayvancılık + süt', () => {
    expect(getOnboardingSteps({})).toEqual(FULL);
  });
  it('ürün sahibi: hayvancılık + süt, tarım adımı yok', () => {
    expect(getOnboardingSteps({ activity: 'livestock', production: 'dairy' })).toEqual(FULL);
  });
  it('besi: sağım ve süt ölçümü sorulmaz', () => {
    expect(getOnboardingSteps({ activity: 'livestock', production: 'beef' })).toEqual([
      'welcome',
      'activity',
      'production',
      'herdSize',
      'legal',
      'summary',
    ]);
  });
  it('süt + besi: sağım adımları var', () => {
    expect(getOnboardingSteps({ production: 'both' })).toContain('milking');
  });
  it('sadece tarım: hayvan soruları yok, arazi adımı var', () => {
    expect(getOnboardingSteps({ activity: 'crop' })).toEqual([
      'welcome',
      'activity',
      'parcels',
      'legal',
      'summary',
    ]);
  });
  it('karma: arazi adımı sürü büyüklüğünden sonra, yasal adımdan önce', () => {
    const s = getOnboardingSteps({ activity: 'both', production: 'dairy' });
    expect(s.indexOf('herdSize')).toBeLessThan(s.indexOf('parcels'));
    expect(s.indexOf('parcels')).toBeLessThan(s.indexOf('legal'));
  });
  it('modül dışı eski cevaplar adım üretmez (tarımdan hayvancılığa dönünce)', () => {
    expect(getOnboardingSteps({ activity: 'crop', production: 'dairy' })).not.toContain('milking');
  });
});

describe('ilerleme sayacı', () => {
  it('özet sayaca girmez; son adım toplam/toplam', () => {
    const a: OnboardingAnswers = { production: 'beef' };
    expect(countedSteps(a)).not.toContain('summary');
    expect(stepProgress(a, 'welcome')).toEqual({ current: 1, total: 5 });
    expect(stepProgress(a, 'legal')).toEqual({ current: 5, total: 5 });
    expect(stepProgress(a, 'summary')).toEqual({ current: 5, total: 5 });
  });
  it('toplam cevaba göre değişir', () => {
    expect(stepProgress({}, 'welcome').total).toBe(7);
    expect(stepProgress({ activity: 'both' }, 'welcome').total).toBe(8);
    expect(stepProgress({ activity: 'crop' }, 'welcome').total).toBe(4);
  });
});

describe('gezinme', () => {
  it('ileri ve geri koşullu adımları atlar', () => {
    const beef: OnboardingAnswers = { production: 'beef' };
    expect(nextStep(beef, 'production')).toBe('herdSize');
    expect(previousStep(beef, 'herdSize')).toBe('production');
    expect(nextStep({}, 'production')).toBe('milking');
  });
  it('son adımdan sonrası ve ilk adımdan öncesi yok', () => {
    expect(nextStep({}, 'summary')).toBeUndefined();
    expect(previousStep({}, 'welcome')).toBeUndefined();
  });
  it('mevcut adım cevap değişince geçersiz kalırsa sıradaki geçerli adıma gider', () => {
    // sağım adındayken kullanıcı geri dönüp besi seçti: milking artık yok
    expect(nextStep({ production: 'beef' }, 'milking')).toBe('herdSize');
  });
});

describe('deriveScope', () => {
  it('varsayılanlar ve kombinasyonlar', () => {
    expect(deriveScope({})).toMatchObject({
      livestock: true,
      crop: false,
      production: 'dairy',
      dairy: true,
      beef: false,
    });
    expect(deriveScope({ activity: 'crop' })).toMatchObject({
      livestock: false,
      crop: true,
      production: undefined,
      dairy: false,
    });
    expect(deriveScope({ activity: 'both', production: 'both' })).toMatchObject({
      livestock: true,
      crop: true,
      dairy: true,
      beef: true,
    });
  });
});
