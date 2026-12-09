import type { InviteDoc, MemberDoc, Role, TenantDoc, UserDoc } from '@suru/domain';

export type TenantErrorCode =
  | 'unauthenticated'
  | 'invalid-argument'
  | 'resource-exhausted'
  | 'permission-denied'
  | 'not-found'
  | 'failed-precondition';

export class TenantError extends Error {
  constructor(
    readonly code: TenantErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'TenantError';
  }
}

export interface WriteOp {
  /** Örn. `tenants/abc/members/uid1`. */
  path: string;
  data: Record<string, unknown>;
  /** `create`: doküman varsa hata; `set`: üzerine yaz; `merge`: alan birleştir; `delete`: sil. */
  mode: 'create' | 'set' | 'merge' | 'delete';
}

/** Firestore erişimi: testte bellek içi sahte, üretimde Admin SDK (`adapters.ts`). */
export interface TenantStore {
  /**
   * Tek işlemde: kullanıcı dokümanını ve tenant'ın var olup olmadığını okur, `plan` ile
   * dönen yazmaları atomik uygular. Plan `undefined` ise yazma yapılmaz.
   */
  transact<T>(
    uid: string,
    tenantId: string,
    plan: (state: {
      user: UserDoc | undefined;
      tenantExists: boolean;
    }) => { ops: WriteOp[]; result: T } | { ops: []; result: T },
  ): Promise<T>;
}

/** Davet işlemleri için tek transaction'da okunan durum. */
export interface InviteState {
  tenantExists: boolean;
  /** `members/{uid}`: işlemi yapan kullanıcının bu işletmedeki üyeliği. */
  caller: MemberDoc | undefined;
  invite: InviteDoc | undefined;
  memberCount: number;
  /** Süresi dolmamış davet sayısı. */
  openInviteCount: number;
  user: UserDoc | undefined;
}

export interface InviteStore {
  /** Okumalar ve `plan`'ın döndürdüğü yazmalar tek transaction'dadır (hepsi ya da hiçbiri). */
  transact<T>(
    ref: { uid: string; tenantId: string; inviteId?: string; now: string },
    plan: (state: InviteState) => { ops: WriteOp[]; result: T },
  ): Promise<T>;
}

/** Auth erişimi: custom claims. */
export interface ClaimsStore {
  getClaims(uid: string): Promise<Record<string, unknown> | undefined | null>;
  setClaims(uid: string, claims: Record<string, unknown>): Promise<void>;
}

/** Üyelik değişince `users/{uid}` üzerinde işaret bırakmak için. */
export interface UserFlagStore {
  markClaimsOverflow(uid: string): Promise<void>;
}

export type { Role, TenantDoc };
