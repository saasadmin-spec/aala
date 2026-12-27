import { describe, expect, it } from 'vitest';
import { parseHours, toMaintenancePlan, type PlanFields } from './equipmentForm';

const empty: PlanFields = {
  title: 'Yağlama',
  intervalDays: '',
  intervalHours: '',
  lastDoneDate: '',
  lastDoneHours: '',
};

describe('ekipman formu', () => {
  it('Türkçe sayı yazımı', () => {
    expect(parseHours('1.250')).toBe(1250);
    expect(parseHours('12,5')).toBe(12.5);
    expect(parseHours(' ')).toBeUndefined();
    expect(parseHours('abc')).toBeNaN();
  });
  it('aralık zorunlu; bozuk sayı ve boş ad reddedilir', () => {
    expect(toMaintenancePlan('p', empty)).toBeUndefined();
    expect(toMaintenancePlan('p', { ...empty, intervalDays: 'x' })).toBeUndefined();
    expect(toMaintenancePlan('p', { ...empty, title: ' ', intervalDays: '30' })).toBeUndefined();
    expect(toMaintenancePlan('p', { ...empty, intervalHours: '250' })).toEqual({
      id: 'p',
      title: 'Yağlama',
      intervalHours: 250,
    });
  });
});
