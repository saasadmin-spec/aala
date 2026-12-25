import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../schemas/settings';
import { cow, day, ev, run } from './testkit';

// Tohumlama günü 60 → beklenen doğum 340.
const pregnant = [
  ev('calving', 0),
  ev('insemination', 60),
  ev('pregnancy_check', 92, { result: 'positive' }),
];

describe('R-DRY-01 kuruya ayırma', () => {
  it('hedef 280. gün ±5; gebelik onayından itibaren planlanır', () => {
    expect(run(pregnant, 93).find('R-DRY-01')).toMatchObject({
      dueDate: day(275),
      windowEnd: day(285),
    });
  });
  it('yapılmazsa doğuma kadar açık kalır; kuruya ayırınca kalkar ve aşama kuru olur', () => {
    expect(run(pregnant, 339).rules).toContain('R-DRY-01');
    expect(run(pregnant, 340).rules).not.toContain('R-DRY-01');
    const r = run([...pregnant, ev('dry_off', 280)], 281);
    expect(r.rules).not.toContain('R-DRY-01');
    expect(r.state.stage).toBe('dry_cow');
  });
  it('gebelik onayı yoksa (iptal edilmiş muayene) görev yok', () => {
    expect(run(pregnant.slice(0, 2), 280).rules.filter((x) => x.startsWith('R-DRY'))).toEqual([]);
  });
});

describe('R-DRY-02..04', () => {
  const dried = [...pregnant, ev('dry_off', 280)];
  it('yakın kuru: 21 gün kala görev ve bayrak', () => {
    expect(run(dried, 300).find('R-DRY-02')).toMatchObject({
      dueDate: day(319),
      protocolRef: 'transition',
    });
    expect(run(dried, 318).state.closeUp).toBeUndefined();
    expect(run(dried, 319).state.closeUp).toBe(true);
  });
  it('zaten yakın kuru grubundaysa gruba alma görevi yok; diğer görevler kalır', () => {
    const r = run(dried, 300, cow({ group: 'YAKIN KURU' }));
    expect(r.rules).not.toContain('R-DRY-02');
    expect(r.rules).toContain('R-DRY-03');
    expect(run(dried, 300, cow({ group: 'Sağmal' })).rules).toContain('R-DRY-02');
    const s = { ...defaultSettings, closeUpGroups: ['Doğumhane'] };
    expect(run(dried, 300, cow({ group: 'Doğumhane' }), s).rules).not.toContain('R-DRY-02');
  });
  it('doğum hazırlığı 7 ve 1 gün kala; doğum gününde hâlâ, ertesi gün yok', () => {
    const tasks = run(dried, 300).tasks.filter((t) => t.ruleId === 'R-DRY-03');
    expect(tasks.map((t) => t.dueDate)).toEqual([day(333), day(339)]);
    expect(run(dried, 340).rules).toContain('R-DRY-03');
    expect(run(dried, 341).rules).not.toContain('R-DRY-03');
  });
  it('doğum kaydı gecikmesi: +7. günde uyarı, bir gün önce yok', () => {
    expect(run(dried, 346).rules).not.toContain('R-DRY-04');
    expect(run(dried, 347).find('R-DRY-04')).toMatchObject({ kind: 'warning', dueDate: day(347) });
  });
  it('doğum kaydedilince tüm R-DRY görevleri kalkar, yeni laktasyon başlar', () => {
    const r = run([...dried, ev('calving', 341)], 342);
    expect(r.rules.filter((x) => x.startsWith('R-DRY'))).toEqual([]);
    expect(r.state).toMatchObject({ stage: 'lactating_cow', lactationNo: 2 });
    expect(r.state.expectedCalvingDate).toBeUndefined();
  });
  it('ayar değişince tarihler yeniden hesaplanır, görev anahtarı aynı kalır', () => {
    const s = { ...defaultSettings, gestationDays: 285, dryOffBeforeCalving: 50 };
    const before = run(pregnant, 93).find('R-DRY-01');
    const after = run(pregnant, 93, undefined, s).find('R-DRY-01');
    expect(after).toMatchObject({ dedupeKey: before?.dedupeKey, dueDate: day(290) });
  });
});
