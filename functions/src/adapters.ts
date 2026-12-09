import { UserDocSchema, type UserDoc } from '@suru/domain';
import type { Auth } from 'firebase-admin/auth';
import type { Firestore } from 'firebase-admin/firestore';
import type { ClaimsStore, TenantStore, UserFlagStore, WriteOp } from './core/types';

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
        for (const op of ops as WriteOp[]) {
          const ref = db.doc(op.path);
          if (op.mode === 'create') tx.create(ref, op.data);
          else if (op.mode === 'set') tx.set(ref, op.data);
          else tx.set(ref, op.data, { merge: true });
        }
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
