import {
  InviteDocSchema,
  MemberDocSchema,
  UserDocSchema,
  type InviteDoc,
  type MemberDoc,
  type UserDoc,
} from '@suru/domain';
import type { ClaimsStore, InviteStore, TenantStore, UserFlagStore, WriteOp } from './types';

/** Testler için bellek içi sahte depolar. */
export class FakeDb {
  docs = new Map<string, Record<string, unknown>>();
  claims = new Map<string, Record<string, unknown>>();
  flags = new Set<string>();
  /** Yazma sırasında hata simülasyonu: atomiklik testi için. */
  failOnPath: string | undefined;

  readonly store: TenantStore = {
    transact: async (uid, tenantId, plan) => {
      const userRaw = this.docs.get(`users/${uid}`);
      const parsed = userRaw ? UserDocSchema.safeParse(userRaw) : undefined;
      const user: UserDoc | undefined = parsed?.success ? parsed.data : undefined;
      const { ops, result } = plan({ user, tenantExists: this.docs.has(`tenants/${tenantId}`) });
      const staged = new Map(this.docs);
      for (const op of ops as WriteOp[]) {
        if (op.path === this.failOnPath) throw new Error('simüle yazma hatası');
        if (op.mode === 'create' && staged.has(op.path)) throw new Error(`zaten var: ${op.path}`);
        if (op.mode === 'delete') staged.delete(op.path);
        else
          staged.set(
            op.path,
            op.mode === 'merge' ? { ...(staged.get(op.path) ?? {}), ...op.data } : op.data,
          );
      }
      this.docs = staged; // hepsi ya da hiçbiri
      return result;
    },
  };

  readonly inviteStore: InviteStore = {
    transact: async ({ uid, tenantId, inviteId, now }, plan) => {
      const base = `tenants/${tenantId}`;
      const callerRaw = this.docs.get(`${base}/members/${uid}`);
      const caller: MemberDoc | undefined = callerRaw
        ? MemberDocSchema.safeParse(callerRaw).data
        : undefined;
      const inviteRaw = inviteId ? this.docs.get(`${base}/invites/${inviteId}`) : undefined;
      const invite: InviteDoc | undefined = inviteRaw
        ? InviteDocSchema.safeParse(inviteRaw).data
        : undefined;
      const under = (col: string) =>
        [...this.docs.entries()].filter(([p]) => p.startsWith(`${base}/${col}/`));
      const userRaw = this.docs.get(`users/${uid}`);
      const user: UserDoc | undefined = userRaw ? UserDocSchema.safeParse(userRaw).data : undefined;
      const { ops, result } = plan({
        tenantExists: this.docs.has(base),
        caller,
        invite,
        memberCount: under('members').length,
        openInviteCount: under('invites').filter(
          ([, d]) => String((d as { expiresAt?: string }).expiresAt) > now,
        ).length,
        user,
      });
      const staged = new Map(this.docs);
      for (const op of ops) {
        if (op.path === this.failOnPath) throw new Error('simüle yazma hatası');
        if (op.mode === 'create' && staged.has(op.path)) throw new Error(`zaten var: ${op.path}`);
        if (op.mode === 'delete') staged.delete(op.path);
        else
          staged.set(
            op.path,
            op.mode === 'merge' ? { ...(staged.get(op.path) ?? {}), ...op.data } : op.data,
          );
      }
      this.docs = staged;
      return result;
    },
  };

  readonly claimStore: ClaimsStore = {
    getClaims: async (uid) => (uid === 'ghost' ? null : this.claims.get(uid)),
    setClaims: async (uid, c) => void this.claims.set(uid, c),
  };

  readonly flagStore: UserFlagStore = {
    markClaimsOverflow: async (uid) => void this.flags.add(uid),
  };
}
