import { describe, expect, it } from 'vitest';
import type { OnboardingAnswers } from '../schemas/onboarding';
import { SummarySchema } from '../schemas/summary';
import { TenantDocSchema } from '../schemas/tenant';
import { taskIdFor } from '../record/taskId';
import { buildTenant } from './buildTenant';

const consent = { kvkkAccepted: true, textVersion: 'v0', audioStorage: false } as const;
const base = {
  uid: 'u1',
  displayName: 'Ayşe',
  today: '2026-12-09',
  now: '2026-12-09T08:00:00+03:00',
} as const;
const build = (answers: OnboardingAnswers) => buildTenant({ ...base, answers, consent });

const SCENARIOS: [string, OnboardingAnswers][] = [
  [
    'ürün sahibi',
    {
      farmName: 'A',
      activity: 'livestock',
      production: 'dairy',
      milkingsPerDay: 2,
      milkMeasurement: 'mechanical_meter',
      herdSizeBand: '1-20',
      feedSupply: 'bought_tmr',
    },
  ],
  [
    'karma',
    {
      activity: 'both',
      production: 'dairy',
      milkMeasurement: 'tank_only',
      feedSupply: 'own_production',
    },
  ],
  ['besi', { activity: 'livestock', production: 'beef' }],
  ['sadece tarım', { activity: 'crop' }],
  ['hepsi atlandı', {}],
  ['ekipmanlı', { equipment: ['milk_tank', 'tractor'] }],
];

describe('buildTenant', () => {
  it.each(SCENARIOS)('%s: tüm dokümanlar şemadan geçer', (_n, a) => {
    const r = build(a);
    expect(TenantDocSchema.safeParse(r.tenant).success).toBe(true);
    expect(SummarySchema.safeParse(r.summary).success).toBe(true);
    expect(r.member.role).toBe('owner');
    expect(r.tenant.createdBy).toBe('u1');
    expect(r.tenant.plan).toBe('pilot');
    expect(r.summary.version).toBe(1);
    expect(r.summary.animals).toEqual({});
  });

  it('görev ve ekipman kimlikleri deterministik ve benzersiz; kurulumu tekrar etmek aynı kimlikleri üretir', () => {
    const a = build({ equipment: ['milk_tank', 'tractor'] });
    const b = build({ equipment: ['milk_tank', 'tractor'] });
    expect(a.tasks.map((t) => t.id)).toEqual(b.tasks.map((t) => t.id));
    expect(new Set(a.tasks.map((t) => t.id)).size).toBe(a.tasks.length);
    expect(a.equipment.map((e) => e.id)).toEqual(['eq-milk_tank', 'eq-tractor']);
    for (const id of a.tasks.map((t) => t.id)) expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('özet açık kurulum görevlerini içerir; 10 dokümandan fazla görev üretilmez', () => {
    const r = build({});
    expect(Object.keys(r.summary.tasks).length).toBe(r.tasks.length);
    expect(r.tasks.length).toBeLessThanOrEqual(10);
    expect(r.tasks.every((t) => t.status === 'open')).toBe(true);
  });

  it('atlanan adımlar ve cevaplananlar kaydedilir', () => {
    const r = build({ farmName: 'A', activity: 'livestock' });
    expect(r.tenant.onboarding.completedSteps).toEqual(['activity', 'farmName']);
    expect(r.tenant.onboarding.skipped).toContain('setup.feed');
    expect(r.tenant.onboarding.completedAt).toBe(base.now);
  });

  it('sağım ayarları tenant ayarlarına yansır', () => {
    const r = build({ production: 'dairy', milkingTimes: ['05:00', '17:00'] });
    expect(r.tenant.settings.milkingTimes).toEqual(['05:00', '17:00']);
    expect(r.tenant.settings.notificationTime).toBe('05:30');
  });

  it('geçersiz cevap reddedilir; displayName yoksa üye alanı yazılmaz', () => {
    expect(() => build({ milkingsPerDay: 3, milkingTimes: ['05:30', '17:30'] })).toThrow();
    const r = buildTenant({ uid: 'u', answers: {}, consent, today: base.today, now: base.now });
    expect('displayName' in r.member).toBe(false);
  });

  it('rıza kaydı tenant dokümanına zaman damgasıyla yazılır; ses saklama seçimi korunur', () => {
    const r = buildTenant({ ...base, answers: {}, consent: { ...consent, audioStorage: true } });
    expect(r.tenant.consent).toEqual({
      acceptedAt: base.now,
      textVersion: 'v0',
      audioStorage: true,
    });
    expect(build({}).tenant.consent.audioStorage).toBe(false);
  });

  it('taskIdFor özel karakterleri temizler', () => {
    expect(taskIdFor('R-SETUP-01:tenant:setup.feed')).toBe('R-SETUP-01_tenant_setup_feed');
  });
});
