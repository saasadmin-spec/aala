import { describe, expect, it } from 'vitest';
import {
  MemberDocSchema,
  SummarySchema,
  TaskSchema,
  TenantDocSchema,
  UserDocSchema,
} from '@suru/domain';
import { MAX_OWNED_TENANTS, createTenantCore, tenantIdFor } from './createTenant';
import { FakeDb } from './testing';
import { TenantError } from './types';

const NOW = new Date('2026-12-09T05:00:00Z');
const consent = { kvkkAccepted: true, textVersion: 'v0', audioStorage: false };
const answers = {
  farmName: 'Aile',
  activity: 'livestock',
  production: 'dairy',
  equipment: ['milk_tank'],
};
const setup = () => {
  const db = new FakeDb();
  const deps = { store: db.store, claims: db.claimStore, now: () => NOW };
  return { db, deps };
};
const input = (requestId = 'req-00000001', extra: Record<string, unknown> = {}) => ({
  requestId,
  answers,
  consent,
  ...extra,
});

describe('createTenantCore', () => {
  it('tüm dokümanları şemaya uygun yazar; owner üyeliği ve claim atanır', async () => {
    const { db, deps } = setup();
    const r = await createTenantCore(
      deps,
      'u1',
      input('req-00000001', { displayName: 'Ayşe', email: 'a@b.c' }),
    );
    expect(r.existing).toBe(false);
    const base = `tenants/${r.tenantId}`;
    expect(TenantDocSchema.safeParse(db.docs.get(base)).success).toBe(true);
    const member = MemberDocSchema.parse(db.docs.get(`${base}/members/u1`));
    expect(member.role).toBe('owner');
    expect(SummarySchema.safeParse(db.docs.get(`${base}/summary/current`)).success).toBe(true);
    const tasks = [...db.docs.entries()].filter(([p]) => p.startsWith(`${base}/tasks/`));
    expect(tasks.length).toBeGreaterThan(0);
    for (const [, t] of tasks) expect(TaskSchema.safeParse(t).success).toBe(true);
    expect(db.docs.has(`${base}/equipment/eq-milk_tank`)).toBe(true);
    const user = UserDocSchema.parse(db.docs.get('users/u1'));
    expect(user).toMatchObject({
      ownedTenantCount: 1,
      preferredTenantId: r.tenantId,
      displayName: 'Ayşe',
    });
    expect(db.claims.get('u1')).toEqual({ t: { [r.tenantId]: 'owner' } });
  });

  it('yazma sayısı bütçeye uyar (≤ 19)', async () => {
    const { db, deps } = setup();
    await createTenantCore(deps, 'u1', {
      requestId: 'req-00000001',
      consent,
      answers: { equipment: ['milk_tank', 'tractor', 'generator', 'mixer_wagon', 'milking_unit'] },
    });
    expect(db.docs.size).toBeLessThanOrEqual(19);
  });

  it('aynı requestId tekrarlanırsa aynı işletme döner, çift kayıt ve ek sayaç yok', async () => {
    const { db, deps } = setup();
    const a = await createTenantCore(deps, 'u1', input());
    const sizeAfterFirst = db.docs.size;
    const b = await createTenantCore(deps, 'u1', input());
    expect(b).toEqual({ tenantId: a.tenantId, existing: true });
    expect(db.docs.size).toBe(sizeAfterFirst);
    expect(UserDocSchema.parse(db.docs.get('users/u1')).ownedTenantCount).toBe(1);
  });

  it('farklı kullanıcılar aynı requestId ile çakışmaz', async () => {
    expect(tenantIdFor('u1', 'req-00000001')).not.toBe(tenantIdFor('u2', 'req-00000001'));
    expect(tenantIdFor('u1', 'req-00000001')).toHaveLength(20);
  });

  it('ikinci işletmede mevcut tercih edilen işletme korunur ve mevcut claim eklenir', async () => {
    const { db, deps } = setup();
    const a = await createTenantCore(deps, 'u1', input('req-00000001'));
    const b = await createTenantCore(deps, 'u1', input('req-00000002'));
    expect(UserDocSchema.parse(db.docs.get('users/u1'))).toMatchObject({
      ownedTenantCount: 2,
      preferredTenantId: a.tenantId,
    });
    expect(db.claims.get('u1')).toEqual({ t: { [a.tenantId]: 'owner', [b.tenantId]: 'owner' } });
  });

  it(`sahip olunan işletme sınırı (${MAX_OWNED_TENANTS}) aşılamaz`, async () => {
    const { db, deps } = setup();
    for (let i = 0; i < MAX_OWNED_TENANTS; i++)
      await createTenantCore(deps, 'u1', input(`req-0000000${i}`));
    const before = db.docs.size;
    await expect(createTenantCore(deps, 'u1', input('req-99999999'))).rejects.toMatchObject({
      code: 'resource-exhausted',
    });
    expect(db.docs.size).toBe(before);
  });

  it('oturumsuz çağrı ve geçersiz girdi reddedilir, hiçbir şey yazılmaz', async () => {
    const { db, deps } = setup();
    await expect(createTenantCore(deps, undefined, input())).rejects.toMatchObject({
      code: 'unauthenticated',
    });
    for (const bad of [
      null,
      {},
      { requestId: 'kısa', answers, consent },
      input('req-00000001', { role: 'owner' }),
      {
        requestId: 'req-00000001',
        answers: { milkingsPerDay: 3, milkingTimes: ['05:30', '17:30'] },
      },
    ]) {
      await expect(createTenantCore(deps, 'u1', bad)).rejects.toBeInstanceOf(TenantError);
    }
    expect(db.docs.size).toBe(0);
    expect(db.claims.size).toBe(0);
  });

  it('KVKK onayı olmadan veya eksik rızayla işletme oluşmaz', async () => {
    const { db, deps } = setup();
    for (const bad of [
      { requestId: 'req-00000001', answers },
      { requestId: 'req-00000001', answers, consent: { ...consent, kvkkAccepted: false } },
      { requestId: 'req-00000001', answers, consent: { kvkkAccepted: true, textVersion: 'v0' } },
    ]) {
      await expect(createTenantCore(deps, 'u1', bad)).rejects.toMatchObject({
        code: 'invalid-argument',
      });
    }
    expect(db.docs.size).toBe(0);
  });

  it('rıza kaydı tenant dokümanına yazılır (ses saklama kapalı varsayılanı korunur)', async () => {
    const { db, deps } = setup();
    const r = await createTenantCore(
      deps,
      'u1',
      input('req-00000001', { consent: { ...consent, audioStorage: true } }),
    );
    expect(TenantDocSchema.parse(db.docs.get(`tenants/${r.tenantId}`)).consent).toMatchObject({
      textVersion: 'v0',
      audioStorage: true,
    });
  });

  it('yazma yarıda hata verirse hiçbir doküman kalmaz ve claim yazılmaz (atomik)', async () => {
    const { db, deps } = setup();
    db.failOnPath = `users/u1`;
    await expect(createTenantCore(deps, 'u1', input())).rejects.toThrow('simüle');
    expect(db.docs.size).toBe(0);
    expect(db.claims.size).toBe(0);
  });

  it('claims sınırı aşılmışsa claim yazılmaz ama işletme oluşur', async () => {
    const { db, deps } = setup();
    const big: Record<string, string> = {};
    for (let i = 0; i < 40; i++) big[`tenant${String(i).padStart(14, '0')}`] = 'advisor';
    db.claims.set('u1', { t: big });
    const r = await createTenantCore(deps, 'u1', input());
    expect(db.docs.has(`tenants/${r.tenantId}`)).toBe(true);
    expect(db.claims.get('u1')).toEqual({ t: big });
  });

  it('claim yazımı yeniden denenebilir: işletme varken tekrar çağrı claim eksiğini tamamlar', async () => {
    const { db, deps } = setup();
    const a = await createTenantCore(deps, 'u1', input());
    db.claims.delete('u1');
    await createTenantCore(deps, 'u1', input());
    expect(db.claims.get('u1')).toEqual({ t: { [a.tenantId]: 'owner' } });
  });

  it('zaman damgası ve bugün İstanbul saatine göre', async () => {
    const { db, deps } = setup();
    const r = await createTenantCore(deps, 'u1', input());
    expect(TenantDocSchema.parse(db.docs.get(`tenants/${r.tenantId}`)).createdAt).toBe(
      '2026-12-09T08:00:00+03:00',
    );
  });
});
