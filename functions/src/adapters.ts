import {
  InviteDocSchema,
  MemberDocSchema,
  UserDocSchema,
  type InviteDoc,
  type MemberDoc,
  type UserDoc,
} from '@suru/domain';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import type { UsageStore } from './core/interpretVoice';
import type { ClaimsStore, InviteStore, TenantStore, UserFlagStore, WriteOp } from './core/types';

function applyOps(tx: FirebaseFirestore.Transaction, db: Firestore, ops: readonly WriteOp[]) {
  for (const op of ops) {
    const ref = db.doc(op.path);
    if (op.mode === 'create') tx.create(ref, op.data);
    else if (op.mode === 'set') tx.set(ref, op.data);
    else if (op.mode === 'delete') tx.delete(ref);
    else tx.set(ref, op.data, { merge: true });
  }
}

/** Admin SDK ile `TenantStore`: kullanıcı + tenant okuması ve tüm yazmalar tek transaction'da. */
export function adminTenantStore(db: Firestore): TenantStore {
  return {
    transact: (uid, tenantId, plan) =>
      db.runTransaction(async (tx) => {
        const [userSnap, tenantSnap] = await Promise.all([
          tx.get(db.doc(`users/${uid}`)),
          tx.get(db.doc(`tenants/${tenantId}`)),
        ]);
        const parsed = userSnap.exists ? UserDocSchema.safeParse(userSnap.data()) : undefined;
        const user: UserDoc | undefined = parsed?.success ? parsed.data : undefined;
        const { ops, result } = plan({ user, tenantExists: tenantSnap.exists });
        applyOps(tx, db, ops as WriteOp[]);
        return result;
      }),
  };
}

export function adminClaimsStore(auth: Auth): ClaimsStore {
  return {
    async getClaims(uid) {
      try {
        return (await auth.getUser(uid)).customClaims;
      } catch (e) {
        if ((e as { code?: string }).code === 'auth/user-not-found') return null;
        throw e;
      }
    },
    async setClaims(uid, claims) {
      await auth.setCustomUserClaims(uid, claims);
    },
  };
}

export function adminUserFlagStore(db: Firestore): UserFlagStore {
  return {
    async markClaimsOverflow(uid) {
      await db.doc(`users/${uid}`).set({ claimsOverflow: true }, { merge: true });
    },
  };
}

/**
 * Davet işlemleri: okumalar (üyelik, davet, kullanıcı, sayımlar) ve yazmalar tek transaction'da.
 * Sayımlar `count()` toplamasıdır (1000 dizin girdisi = 1 okuma): yalnızca owner'ın davet
 * oluşturduğu ve birinin davete katıldığı nadir anlarda çalışır.
 */
export function adminInviteStore(db: Firestore): InviteStore {
  return {
    transact: ({ uid, tenantId, inviteId, now }, plan) =>
      db.runTransaction(async (tx) => {
        const base = `tenants/${tenantId}`;
        const [tenantSnap, callerSnap, inviteSnap, userSnap, members, open] = await Promise.all([
          tx.get(db.doc(base)),
          tx.get(db.doc(`${base}/members/${uid}`)),
          inviteId ? tx.get(db.doc(`${base}/invites/${inviteId}`)) : Promise.resolve(undefined),
          tx.get(db.doc(`users/${uid}`)),
          tx.get(db.collection(`${base}/members`).count()),
          tx.get(db.collection(`${base}/invites`).where('expiresAt', '>', now).count()),
        ]);
        const caller: MemberDoc | undefined = callerSnap.exists
          ? MemberDocSchema.safeParse(callerSnap.data()).data
          : undefined;
        const invite: InviteDoc | undefined = inviteSnap?.exists
          ? InviteDocSchema.safeParse(inviteSnap.data()).data
          : undefined;
        const user: UserDoc | undefined = userSnap.exists
          ? UserDocSchema.safeParse(userSnap.data()).data
          : undefined;
        const { ops, result } = plan({
          tenantExists: tenantSnap.exists,
          caller,
          invite,
          memberCount: members.data().count,
          openInviteCount: open.data().count,
          user,
        });
        applyOps(tx, db, ops);
        return result;
      }),
  };
}

/** `usage/{gün}.voiceCalls`: tenant başına günlük sesli kayıt sayacı (1 okuma + 1 yazma). */
export function adminUsageStore(db: Firestore): UsageStore {
  return {
    reserve: (tenantId, day, limit) =>
      db.runTransaction(async (tx) => {
        const ref = db.doc(`tenants/${tenantId}/usage/${day}`);
        const used = Number((await tx.get(ref)).data()?.voiceCalls ?? 0);
        if (used >= limit) return false;
        tx.set(ref, { voiceCalls: used + 1 }, { merge: true });
        return true;
      }),
  };
}
