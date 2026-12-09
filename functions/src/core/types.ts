import type { Role, TenantDoc, UserDoc } from '@suru/domain';

export type TenantErrorCode = 'unauthenticated' | 'invalid-argument' | 'resource-exhausted';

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
  /** `create`: doküman varsa hata; `set`: üzerine yaz; `merge`: alan birleştir. */
  mode: 'create' | 'set' | 'merge';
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
