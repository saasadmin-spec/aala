import { describe, expect, it } from 'vitest';
import { addDays, addMonths } from '../date';
import { defaultSettings } from '../schemas/settings';
import { cow, day, ev, run } from './testkit';

// Doğum günü = T0 (day(0)).
const calf = cow({ birthDate: day(0) });
const male = cow({ birthDate: day(0), sex: 'male' });

describe('R-CALF-01 yenidoğan', () => {
  it('doğum günü ağız sütü ve göbek bakımı; ertesi gün açık, sonra kalkar', () => {
    expect(run([], 0, calf).rules.filter((r) => r === 'R-CALF-01')).toHaveLength(2);
    expect(run([], 1, calf).rules).toContain('R-CALF-01');
    expect(run([], 2, calf).rules).not.toContain('R-CALF-01');
  });
  it('ağız sütü kaydedilince o görev kalkar', () => {
    const r = run([ev('colostrum_given', 0)], 0, calf);
    expect(r.find('R-CALF-01', ':colostrum')).toBeUndefined();
    expect(r.find('R-CALF-01', ':navel')).toBeDefined();
  });
  it('yasal bildirim görevi yalnızca süre ayarlanınca üretilir', () => {
    expect(run([], 0, calf).find('R-CALF-01', ':register')).toBeUndefined();
    const s = { ...defaultSettings, calfRegistrationDays: 30 };
    expect(run([], 5, calf, s).find('R-CALF-01', ':register')).toMatchObject({
      windowEnd: day(30),
    });
  });
  it('doğum tarihi yoksa görev yok, uyarı var', () => {
    const r = run([], 0, cow({ birthDate: undefined }));
    expect(r.tasks).toEqual([]);
    expect(r.warnings.map((w) => w.code)).toContain('missing_birth_date');
  });
});

describe('R-CALF-02/03 sütten kesme', () => {
  it('60. gün görevi; kesilince kalkar ve aşama değişir', () => {
    expect(run([], 10, calf).find('R-CALF-02')).toMatchObject({ dueDate: day(60) });
    const r = run([ev('weaning', 60)], 61, calf);
    expect(r.state.stage).toBe('weaned_calf');
    expect(r.rules).not.toContain('R-CALF-02');
  });
});

describe('R-HEIFER', () => {
  const sixMonths = addMonths(day(0), 6);
  const toN = (date: string) => Math.round((Date.parse(date) - Date.parse(day(0))) / 86_400_000);
  it('R-HEIFER-01: 6. ayda düve, bir gün önce buzağı', () => {
    expect(run([], toN(sixMonths), calf).state.stage).toBe('heifer');
    expect(run([], toN(addDays(sixMonths, -1)), calf).state.stage).toBe('suckling_calf');
  });
  it('R-HEIFER-02: 14. ayda uygun; öncesinde genç; görev o güne planlı', () => {
    const at = toN(addMonths(day(0), 14));
    expect(run([], at - 1, calf).state.repro).toBe('too_young');
    expect(run([], at, calf).state.repro).toBe('eligible');
    expect(run([], at - 30, calf).find('R-HEIFER-02')).toMatchObject({ dueDate: day(at) });
  });
  it('R-HEIFER-02: kilo ergin ağırlığın %55 altındaysa uygun değil', () => {
    const at = toN(addMonths(day(0), 15));
    const light = run([ev('weight', at - 5, { kg: 300 })], at, calf);
    expect(light.state.repro).toBe('too_young');
    expect(light.rules).not.toContain('R-HEIFER-02');
    expect(run([ev('weight', at - 5, { kg: 360 })], at, calf).state.repro).toBe('eligible');
  });
  it('R-HEIFER-03/04: düve → gebe düve (kuruya ayırma yok) → ilk doğum', () => {
    const h = cow({ birthDate: '2024-01-01' });
    const preg = [ev('insemination', 0), ev('pregnancy_check', 32, { result: 'positive' })];
    const p = run(preg, 270, h);
    expect(p.state).toMatchObject({ stage: 'pregnant_heifer', repro: 'pregnant', closeUp: true });
    expect(p.rules).toContain('R-DRY-02');
    expect(p.rules).toContain('R-DRY-03');
    expect(p.rules).not.toContain('R-DRY-01');
    const born = run([...preg, ev('calving', 280)], 281, h);
    expect(born.state).toMatchObject({ stage: 'lactating_cow', lactationNo: 1 });
  });
});

describe('R-BULL-01 ve priorLactations', () => {
  it('6 aylık erkek: genç boğa ve karar kartı; bir gün önce yok', () => {
    const at = 184; // 2026-03-01 + 6 ay = 2026-09-01
    expect(run([], at - 1, male).rules).not.toContain('R-BULL-01');
    const r = run([], at, male);
    expect(r.state).toMatchObject({ stage: 'young_bull', repro: 'not_applicable' });
    expect(r.rules).toContain('R-BULL-01');
  });
  it('geçmiş laktasyonu olan inek, doğum kaydı olmadan da sağmaldır', () => {
    const r = run([], 0, cow({ priorLactations: 2 }));
    expect(r.state).toMatchObject({ stage: 'lactating_cow', lactationNo: 2, repro: 'eligible' });
  });
});

describe('priorDry (kurulumda kuru girilen inek)', () => {
  const dryCow = cow({ priorLactations: 1, priorDry: true });

  it('kuru döneme koyar; eksik bayrakta sağmal', () => {
    expect(run([], 0, dryCow).state.stage).toBe('dry_cow');
    expect(run([], 0, cow({ priorLactations: 1 })).state.stage).toBe('lactating_cow');
  });
  it('doğum kaydı bayrağı geçersiz kılar, kayıt iptal edilince kuru döner', () => {
    const calving = { id: 'c1', type: 'calving' as const, date: day(0) };
    expect(run([calving], 0, dryCow).state.stage).toBe('lactating_cow');
    expect(run([], 0, dryCow).state.stage).toBe('dry_cow');
  });
});
