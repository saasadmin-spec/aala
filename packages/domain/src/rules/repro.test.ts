import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../schemas/settings';
import { TaskDraftSchema } from '../schemas/task';
import { cow, day, ev, run } from './testkit';

const calved = [ev('calving', 0)];

describe('R-REPRO-01..03 doğum sonrası', () => {
  it('doğum: sağmal, bekleme süresi, laktasyon 1, taze inek takibi', () => {
    const r = run(calved, 0);
    expect(r.state).toMatchObject({
      stage: 'lactating_cow',
      repro: 'voluntary_waiting',
      lactationNo: 1,
    });
    expect(r.find('R-REPRO-01')).toMatchObject({ dueDate: day(0), windowEnd: day(10) });
  });
  it('R-REPRO-01 pencerenin son günü var, ertesi gün yok', () => {
    expect(run(calved, 10).rules).toContain('R-REPRO-01');
    expect(run(calved, 11).rules).not.toContain('R-REPRO-01');
  });
  it('bekleme süresi dolunca uygun olur', () => {
    expect(run(calved, 49).state.repro).toBe('voluntary_waiting');
    expect(run(calved, 50).state.repro).toBe('eligible');
    expect(run(calved, 20).find('R-REPRO-02')).toMatchObject({
      dueDate: day(50),
      windowEnd: day(69),
    });
  });
  it('R-REPRO-03 tam 70. günde; bir gün önce yok', () => {
    expect(run(calved, 69).rules).not.toContain('R-REPRO-03');
    expect(run(calved, 70).find('R-REPRO-03')).toMatchObject({ kind: 'warning', dueDate: day(70) });
    expect(run(calved, 70).rules).not.toContain('R-REPRO-02');
  });
  it('kızgınlık veya tohumlama varsa gecikme uyarısı yok', () => {
    expect(run([...calved, ev('heat_observed', 40)], 80).rules).not.toContain('R-REPRO-03');
    expect(run([...calved, ev('insemination', 55)], 80).rules).not.toContain('R-REPRO-03');
  });
  it('iptal edilmiş doğum (zaman çizgisinde yok): hiçbir doğum görevi üretilmez', () => {
    expect(run([], 70).rules).not.toContain('R-REPRO-03');
  });
});

describe('R-REPRO-04 sonraki kızgınlık', () => {
  const heat = [...calved, ev('heat_observed', 60)];
  it('21 gün sonra ±3 günlük pencere; pencere bitince kalkar', () => {
    expect(run(heat, 61).find('R-REPRO-04')).toMatchObject({
      dueDate: day(78),
      windowEnd: day(84),
    });
    expect(run(heat, 84).rules).toContain('R-REPRO-04');
    expect(run(heat, 85).rules).not.toContain('R-REPRO-04');
  });
  it('aynı gün tohumlanırsa kalkar', () => {
    expect(run([...heat, ev('insemination', 60)], 61).rules).not.toContain('R-REPRO-04');
  });
});

describe('R-REPRO-05 tohumlama', () => {
  const bred = [...calved, ev('insemination', 60)];
  it('durum tohumlandı; muayene ve geri dönüş kızgınlığı görevi', () => {
    const r = run(bred, 61);
    expect(r.state).toMatchObject({ repro: 'inseminated', lastInseminationDate: day(60) });
    expect(r.find('R-REPRO-05', ':check')).toMatchObject({ dueDate: day(92), kind: 'action' });
    expect(r.find('R-REPRO-05', ':heat')).toMatchObject({ dueDate: day(78), windowEnd: day(84) });
  });
  it('pencere bitince yalnızca (gecikmiş de olsa) muayene kalır', () => {
    const r = run(bred, 120);
    expect(r.find('R-REPRO-05', ':heat')).toBeUndefined();
    expect(r.find('R-REPRO-05', ':check')).toBeDefined();
  });
  it('geri dönen kızgınlık tohumlamayı düşürür', () => {
    const r = run([...bred, ev('heat_observed', 80)], 81);
    expect(r.state.repro).toBe('eligible');
    expect(r.rules).not.toContain('R-REPRO-05');
    expect(r.rules).toContain('R-REPRO-04');
  });
  it('belirsiz muayene: 7 gün sonra yeniden kontrol', () => {
    const r = run([...bred, ev('pregnancy_check', 92, { result: 'uncertain' })], 93);
    expect(r.state.repro).toBe('inseminated');
    expect(r.find('R-REPRO-05', ':recheck:' + day(92))).toMatchObject({ dueDate: day(99) });
  });
});

describe('R-REPRO-06/07 gebelik muayenesi', () => {
  const bred = [...calved, ev('insemination', 60)];
  it('pozitif: gebe, beklenen doğum = tohumlama + 280', () => {
    const r = run([...bred, ev('pregnancy_check', 92, { result: 'positive' })], 93);
    expect(r.state).toMatchObject({ repro: 'pregnant', expectedCalvingDate: day(340) });
    expect(r.rules).not.toContain('R-REPRO-05');
  });
  it('tohumlama kaydı yoksa uyarı, beklenen tarih yok', () => {
    const r = run([ev('pregnancy_check', 92, { result: 'positive' })], 93);
    expect(r.warnings.map((w) => w.code)).toContain('pregnancy_without_service');
    expect(r.state.expectedCalvingDate).toBeUndefined();
  });
  it('negatif → yeniden tohumlama → pozitif', () => {
    const neg = [...bred, ev('pregnancy_check', 92, { result: 'negative' })];
    expect(run(neg, 93).state.repro).toBe('eligible');
    expect(run(neg, 116).find('R-REPRO-07')).toMatchObject({
      dueDate: day(92),
      windowEnd: day(116),
    });
    expect(run(neg, 117).rules).not.toContain('R-REPRO-07');
    const again = [
      ...neg,
      ev('insemination', 100),
      ev('pregnancy_check', 132, { result: 'positive' }),
    ];
    expect(run(again, 133).state).toMatchObject({
      repro: 'pregnant',
      expectedCalvingDate: day(380),
    });
  });
});

describe('R-REPRO-08 yavru atma', () => {
  const events = [
    ...calved,
    ev('insemination', 60),
    ev('pregnancy_check', 92, { result: 'positive' }),
    ev('abortion', 150),
  ];
  it('gebelik düşer; veteriner uyarısı ve laktasyon sorusu', () => {
    const r = run(events, 151);
    expect(r.state.repro).toBe('open_problem');
    expect(r.state.expectedCalvingDate).toBeUndefined();
    expect(r.rules.filter((x) => x === 'R-REPRO-08')).toHaveLength(2);
    expect(r.rules).not.toContain('R-DRY-01');
  });
  it('atmadan bir gün önce henüz gebe', () => {
    expect(run(events, 149).state.repro).toBe('pregnant');
    expect(run(events, 149).warnings.map((w) => w.code)).toContain('future_event');
  });
  it('yeni kızgınlık uyarıyı kaldırır', () => {
    expect(run([...events, ev('heat_observed', 175)], 176).rules).not.toContain('R-REPRO-08');
  });
});

describe('R-REPRO-09 tekrarlayan tohumlama', () => {
  const three = [
    ...calved,
    ev('insemination', 60),
    ev('pregnancy_check', 92, { result: 'negative' }),
    ev('insemination', 105),
    ev('pregnancy_check', 137, { result: 'negative' }),
    ev('insemination', 150),
    ev('pregnancy_check', 182, { result: 'negative' }),
  ];
  it('üçüncü başarısız tohumlamada uyarı ve sorunlu durum', () => {
    const r = run(three, 183);
    expect(r.state.repro).toBe('open_problem');
    expect(r.find('R-REPRO-09')).toMatchObject({ params: { count: 3 } });
  });
  it('ikide uyarı yok; eşik ayardan okunur', () => {
    expect(run(three.slice(0, 5), 140).rules).not.toContain('R-REPRO-09');
    const s = { ...defaultSettings, repeatBreedingCount: 2 };
    expect(run(three.slice(0, 5), 140, cow(), s).rules).toContain('R-REPRO-09');
  });
});

describe('genel', () => {
  it('pasif hayvana görev üretilmez; çıktı şemaya uyar ve deterministiktir', () => {
    expect(run(calved, 5, cow({ active: false })).tasks).toEqual([]);
    const a = run([...calved, ev('insemination', 60)], 61);
    for (const t of a.tasks) TaskDraftSchema.parse(t);
    expect(run([ev('insemination', 60), ...calved], 61).tasks).toEqual(a.tasks);
  });
});
