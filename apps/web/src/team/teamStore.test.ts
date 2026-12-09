import { describe, expect, it, vi } from 'vitest';
import { createTeamStore, type TeamInvite, type TeamMember, type TeamService } from './teamStore';

const members: TeamMember[] = [
  { uid: 'o1', role: 'owner', displayName: 'Ayşe', joinedAt: '2026-12-01T08:00:00+03:00' },
  { uid: 'w1', role: 'worker', joinedAt: '2026-12-02T08:00:00+03:00' },
];
const invites: TeamInvite[] = [{ id: 'inv1', role: 'vet', expiresAt: '2026-12-16T08:00:00+03:00' }];

function setup(over: Partial<TeamService> = {}) {
  const service: TeamService = {
    listMembers: vi.fn(async () => members),
    listInvites: vi.fn(async () => invites),
    setRole: vi.fn(async () => undefined),
    removeMember: vi.fn(async () => undefined),
    revokeInvite: vi.fn(async () => undefined),
    createInvite: vi.fn(async () => ({
      code: 'K'.repeat(22),
      inviteId: 'inv2',
      expiresAt: '2026-12-17T08:00:00+03:00',
    })),
    ...over,
  };
  const store = createTeamStore({ service, origin: () => 'https://app.test' });
  return { store, service, s: () => store.getState() };
}

describe('teamStore', () => {
  it('yükler: üyeler ve davetler tek seferde', async () => {
    const { s, service } = setup();
    await s().load('t1');
    expect(s().phase).toBe('ready');
    expect(s().members).toHaveLength(2);
    expect(service.listMembers).toHaveBeenCalledTimes(1);
    expect(service.listInvites).toHaveBeenCalledTimes(1);
  });

  it('yükleme hatası', async () => {
    const { s } = setup({
      listMembers: async () => {
        throw new Error('x');
      },
    });
    await s().load('t1');
    expect(s().phase).toBe('error');
    expect(s().error).toBe('team.error.load');
  });

  it('davet oluşturur: bağlantı bir kez gösterilir, açık davetlere eklenir (yeniden okuma yok)', async () => {
    const { s, service } = setup();
    await s().load('t1');
    await s().createInvite('vet');
    expect(service.createInvite).toHaveBeenCalledWith('t1', 'vet');
    expect(s().newInvite).toEqual({
      link: `https://app.test/davet/t1/${'K'.repeat(22)}`,
      role: 'vet',
      expiresAt: '2026-12-17T08:00:00+03:00',
    });
    expect(s().invites.map((i) => i.id)).toEqual(['inv1', 'inv2']);
    expect(service.listInvites).toHaveBeenCalledTimes(1);
    s().dismissInvite();
    expect(s().newInvite).toBeNull();
  });

  it('sınır hatası ayrı mesaj verir; diğer hatalar genel', async () => {
    const limit = setup({
      createInvite: async () => {
        throw { code: 'functions/resource-exhausted' };
      },
    });
    await limit.s().load('t1');
    await limit.s().createInvite('worker');
    expect(limit.s().error).toBe('team.error.limit');
    expect(limit.s().newInvite).toBeNull();

    const other = setup({
      createInvite: async () => {
        throw { code: 'functions/internal' };
      },
    });
    await other.s().load('t1');
    await other.s().createInvite('worker');
    expect(other.s().error).toBe('team.error.action');
  });

  it('rol değiştirir, üyeyi çıkarır, daveti iptal eder (yerel güncelleme)', async () => {
    const { s, service } = setup();
    await s().load('t1');
    await s().changeRole('w1', 'manager');
    expect(service.setRole).toHaveBeenCalledWith('t1', 'w1', 'manager');
    expect(s().members.find((m) => m.uid === 'w1')?.role).toBe('manager');
    await s().removeMember('w1');
    expect(s().members.map((m) => m.uid)).toEqual(['o1']);
    await s().revokeInvite('inv1');
    expect(s().invites).toEqual([]);
  });

  it('işlem hatasında liste değişmez, hata gösterilir; sonraki işlem hatayı temizler', async () => {
    let fail = true;
    const { s } = setup({
      removeMember: async () => {
        if (fail) throw new Error('ağ');
      },
    });
    await s().load('t1');
    await s().removeMember('w1');
    expect(s().members).toHaveLength(2);
    expect(s().error).toBe('team.error.action');
    fail = false;
    await s().removeMember('w1');
    expect(s().members).toHaveLength(1);
    expect(s().error).toBeNull();
  });

  it('işlem sürerken ikinci işlem yok sayılır (çift dokunma)', async () => {
    let release: () => void = () => undefined;
    const { s, service } = setup({
      createInvite: vi.fn(
        () =>
          new Promise<{ code: string; inviteId: string; expiresAt: string }>((resolve) => {
            release = () => resolve({ code: 'K'.repeat(22), inviteId: 'i', expiresAt: 'x' });
          }),
      ),
    });
    await s().load('t1');
    const first = s().createInvite('vet');
    await s().createInvite('vet');
    release();
    await first;
    expect(service.createInvite).toHaveBeenCalledTimes(1);
  });
});
