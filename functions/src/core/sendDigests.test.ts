import { describe, expect, it } from 'vitest';
import { sendDigestsCore, type DigestDeps, type Message } from './sendDigests';

const NOW = new Date('2026-03-10T04:31:00Z'); // İstanbul 07:31 → 07:30 dilimi
const task = {
  ruleId: 'R-DRY-01',
  kind: 'action',
  dueDate: '2026-03-10',
  titleKey: 'task.dry01',
  params: {},
  animalId: 'a1',
};
const summary = (tasks: object) => ({
  schema: 2,
  version: 1,
  updatedAt: '2026-03-10T06:00:00+03:00',
  animals: { a1: { name: 'Sarıkız', stage: 'dry_cow', repro: 'pregnant' } },
  tasks,
});
const user = (extra: object = {}) => ({
  ownedTenantCount: 1,
  createdAt: '2026-01-01T00:00:00+03:00',
  push: { slot: '07:30', devices: { d1: { token: 't1', updatedAt: 'x' } } },
  ...extra,
});

function setup(
  users: { uid: string; data: unknown }[],
  dead: number[] = [],
  tasks: object = { t: task },
) {
  const log = {
    slots: [] as string[],
    reads: 0,
    sent: [] as Message[],
    marked: [] as string[],
    removed: [] as string[],
  };
  const deps: DigestDeps = {
    store: {
      usersAt: async (slot) => {
        log.slots.push(slot);
        log.reads += Math.max(1, users.length);
        return users;
      },
      summary: async () => {
        log.reads++;
        return summary(tasks);
      },
      markSent: async (uid) => void log.marked.push(uid),
      removeDevices: async (_uid, ids) => void log.removed.push(...ids),
    },
    roles: async (uid) => ({ [`t-${uid}`]: 'owner' }),
    send: async (_tokens, message) => {
      log.sent.push(message);
      return dead;
    },
    now: () => NOW,
  };
  return { deps, log };
}

describe('sendDigestsCore', () => {
  it('dilimdeki kullanıcıya tek bildirim; tek işte hayvan sayfası açılır', async () => {
    const { deps, log } = setup([{ uid: 'u1', data: user() }]);
    expect(await sendDigestsCore(deps)).toEqual({ sent: 1, failed: 0 });
    expect(log.slots).toEqual(['07:30']);
    expect(log.sent).toEqual([
      { title: 'Bugün 1 iş', body: 'Sarıkız: Kuruya ayır', url: '/hayvan/a1' },
    ]);
    expect(log.marked).toEqual(['u1']);
  });
  it('çok işte ilk üçünü sayar, ana ekranı açar', async () => {
    const many = Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`t${i}`, task]));
    const { deps, log } = setup([{ uid: 'u1', data: user() }], [], many);
    await sendDigestsCore(deps);
    expect(log.sent[0]!.body.split('\n')).toHaveLength(4);
    expect(log.sent[0]!.body).toContain('ve 2 iş daha');
    expect(log.sent[0]!.url).toBe('/');
  });
  it('aynı gün yinelemez, cihazsıza ve işi olmayana göndermez', async () => {
    for (const s of [
      setup([{ uid: 'u1', data: user({ lastDigestOn: '2026-03-10' }) }]),
      setup([{ uid: 'u1', data: user({ push: { slot: '07:30' } }) }]),
      setup([{ uid: 'u1', data: user() }], [], {}),
    ]) {
      await sendDigestsCore(s.deps);
      expect(s.log.sent).toEqual([]);
      expect(s.log.marked).toEqual([]);
    }
  });
  it('geçersiz cihazı siler; hiçbirine ulaşmadıysa gönderildi saymaz', async () => {
    const { deps, log } = setup([{ uid: 'u1', data: user() }], [0]);
    await sendDigestsCore(deps);
    expect(log.removed).toEqual(['d1']);
    expect(log.marked).toEqual([]);
  });
  it('100 işletmede okuma sayısı 200 (kullanıcı + özet)', async () => {
    const users = Array.from({ length: 100 }, (_, i) => ({ uid: `u${i}`, data: user() }));
    const { deps, log } = setup(users);
    await sendDigestsCore(deps);
    expect(log.reads).toBe(200);
    expect(log.sent).toHaveLength(100);
  });
});
