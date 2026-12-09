import { createStore, type StoreApi } from 'zustand/vanilla';
import type { InviteRole, Role } from '@suru/domain';
import { errorCode } from '../auth/errors';
import { buildInviteLink } from './link';

export interface TeamMember {
  uid: string;
  role: Role;
  displayName?: string;
  joinedAt: string;
}
export interface TeamInvite {
  id: string;
  role: InviteRole;
  expiresAt: string;
}

/** Firestore/Functions erişimi: testte sahte, üretimde `firebaseTeamService.ts`. */
export interface TeamService {
  /** Tek sorgu, `limit` ile; canlı dinleyici yok. */
  listMembers(tenantId: string): Promise<TeamMember[]>;
  /** Süresi dolmamış davetler. */
  listInvites(tenantId: string): Promise<TeamInvite[]>;
  setRole(tenantId: string, uid: string, role: Role): Promise<void>;
  removeMember(tenantId: string, uid: string): Promise<void>;
  revokeInvite(tenantId: string, inviteId: string): Promise<void>;
  createInvite(
    tenantId: string,
    role: InviteRole,
  ): Promise<{ code: string; inviteId: string; expiresAt: string }>;
}

export type TeamErrorKey = 'team.error.load' | 'team.error.action' | 'team.error.limit';

export interface NewInvite {
  link: string;
  role: InviteRole;
  expiresAt: string;
}

export interface TeamState {
  phase: 'loading' | 'ready' | 'error';
  tenantId: string | null;
  members: TeamMember[];
  invites: TeamInvite[];
  busy: boolean;
  error: TeamErrorKey | null;
  /** Yalnızca oluşturulduğu anda gösterilir; kod bir daha okunamaz. */
  newInvite: NewInvite | null;
}

export interface TeamActions {
  load(tenantId: string): Promise<void>;
  createInvite(role: InviteRole): Promise<void>;
  dismissInvite(): void;
  changeRole(uid: string, role: Role): Promise<void>;
  removeMember(uid: string): Promise<void>;
  revokeInvite(inviteId: string): Promise<void>;
}

export type TeamStore = StoreApi<TeamState & TeamActions>;

export interface TeamDeps {
  service: TeamService;
  origin: () => string;
}

const initial: TeamState = {
  phase: 'loading',
  tenantId: null,
  members: [],
  invites: [],
  busy: false,
  error: null,
  newInvite: null,
};

export function createTeamStore(deps: TeamDeps): TeamStore {
  return createStore<TeamState & TeamActions>()((set, get) => {
    /** İşlemden sonra listeyi yeniden okumadan yerel durumu günceller (okuma tasarrufu). */
    const run = async (op: (tenantId: string) => Promise<void>, limitKey = false) => {
      const { tenantId, busy } = get();
      if (!tenantId || busy) return;
      set({ busy: true, error: null });
      try {
        await op(tenantId);
        set({ busy: false });
      } catch (e) {
        const exhausted = limitKey && errorCode(e) === 'functions/resource-exhausted';
        set({ busy: false, error: exhausted ? 'team.error.limit' : 'team.error.action' });
      }
    };

    return {
      ...initial,

      async load(tenantId) {
        set({ ...initial, tenantId });
        try {
          const [members, invites] = await Promise.all([
            deps.service.listMembers(tenantId),
            deps.service.listInvites(tenantId),
          ]);
          set({ phase: 'ready', members, invites });
        } catch {
          set({ phase: 'error', error: 'team.error.load' });
        }
      },

      createInvite: (role) =>
        run(async (tenantId) => {
          const r = await deps.service.createInvite(tenantId, role);
          set((s) => ({
            invites: [...s.invites, { id: r.inviteId, role, expiresAt: r.expiresAt }],
            newInvite: {
              link: buildInviteLink(deps.origin(), tenantId, r.code),
              role,
              expiresAt: r.expiresAt,
            },
          }));
        }, true),

      dismissInvite: () => set({ newInvite: null }),

      changeRole: (uid, role) =>
        run(async (tenantId) => {
          await deps.service.setRole(tenantId, uid, role);
          set((s) => ({ members: s.members.map((m) => (m.uid === uid ? { ...m, role } : m)) }));
        }),

      removeMember: (uid) =>
        run(async (tenantId) => {
          await deps.service.removeMember(tenantId, uid);
          set((s) => ({ members: s.members.filter((m) => m.uid !== uid) }));
        }),

      revokeInvite: (inviteId) =>
        run(async (tenantId) => {
          await deps.service.revokeInvite(tenantId, inviteId);
          set((s) => ({ invites: s.invites.filter((i) => i.id !== inviteId) }));
        }),
    };
  });
}
