import { describe, expect, it } from 'vitest';
import { syncMemberClaims } from './syncMemberClaims';
import { FakeDb } from './testing';

const run = (
  db: FakeDb,
  tenantId: string,
  uid: string,
  role?: 'owner' | 'manager' | 'worker' | 'vet' | 'advisor',
) =>
  syncMemberClaims(
    { claims: db.claimStore, flags: db.flagStore },
    tenantId,
    uid,
    role ? { role } : undefined,
  );

describe('syncMemberClaims', () => {
  it('üye eklenince claim yazılır, rol değişince güncellenir, silinince kalkar', async () => {
    const db = new FakeDb();
    expect(await run(db, 'a', 'u1', 'worker')).toBe('updated');
    expect(db.claims.get('u1')).toEqual({ t: { a: 'worker' } });
    expect(await run(db, 'a', 'u1', 'manager')).toBe('updated');
    expect(db.claims.get('u1')).toEqual({ t: { a: 'manager' } });
    expect(await run(db, 'a', 'u1')).toBe('updated');
    expect(db.claims.get('u1')).toEqual({});
  });
  it('idempotent: aynı durum tekrar yazılmaz', async () => {
    const db = new FakeDb();
    await run(db, 'a', 'u1', 'vet');
    expect(await run(db, 'a', 'u1', 'vet')).toBe('unchanged');
    expect(await run(db, 'zzz', 'u1')).toBe('unchanged');
  });
  it('birden çok işletmeyi birleştirir', async () => {
    const db = new FakeDb();
    await run(db, 'a', 'u1', 'owner');
    await run(db, 'b', 'u1', 'vet');
    expect(db.claims.get('u1')).toEqual({ t: { a: 'owner', b: 'vet' } });
  });
  it('Auth kullanıcısı yoksa sessizce atlanır', async () => {
    expect(await run(new FakeDb(), 'a', 'ghost', 'owner')).toBe('no-user');
  });
  it('sınır aşılınca claim yazılmaz, kullanıcı işaretlenir', async () => {
    const db = new FakeDb();
    const big: Record<string, string> = {};
    for (let i = 0; i < 40; i++) big[`tenant${String(i).padStart(14, '0')}`] = 'advisor';
    db.claims.set('u1', { t: big });
    expect(await run(db, 'new', 'u1', 'owner')).toBe('overflow');
    expect(db.flags.has('u1')).toBe(true);
    expect(db.claims.get('u1')).toEqual({ t: big });
  });
});
