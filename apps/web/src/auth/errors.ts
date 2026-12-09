import type { TrKey } from '../i18n/tr';

export type AuthErrorKey = Extract<
  TrKey,
  `auth.error.${string}` | `tenant.error.${string}` | `invite.error.${string}`
>;

/** Firebase/Functions hata kodundan (`auth/...`, `functions/...`) kullanıcıya gösterilecek anahtar. `null`: sessiz (kullanıcı iptal etti). */
export function mapAuthError(code: string | undefined): AuthErrorKey | null {
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return null;
    case 'auth/popup-blocked':
      return 'auth.error.popupBlocked';
    case 'auth/network-request-failed':
    case 'functions/unavailable':
    case 'functions/deadline-exceeded':
      return 'auth.error.network';
    case 'auth/invalid-email':
      return 'auth.error.invalidEmail';
    case 'auth/invalid-action-code':
    case 'auth/expired-action-code':
      return 'auth.error.linkInvalid';
    case 'functions/resource-exhausted':
      return 'tenant.error.limit';
    case 'functions/invalid-argument':
      return 'tenant.error.invalid';
    default:
      return 'auth.error.unknown';
  }
}

/** Davet kabulü hataları: aynı kod burada işletme kotasından farklı anlama gelir. */
export function mapInviteError(code: string | undefined): AuthErrorKey | null {
  switch (code) {
    case 'functions/not-found':
      return 'invite.error.invalid';
    case 'functions/failed-precondition':
      return 'invite.error.expired';
    case 'functions/resource-exhausted':
      return 'invite.error.limit';
    case 'functions/invalid-argument':
      return 'invite.error.invalid';
    default:
      return mapAuthError(code) === 'auth.error.network'
        ? 'auth.error.network'
        : 'invite.error.failed';
  }
}

export function errorCode(e: unknown): string | undefined {
  if (typeof e === 'object' && e !== null && 'code' in e) {
    const c = (e as { code: unknown }).code;
    return typeof c === 'string' ? c : undefined;
  }
  return undefined;
}

/** Yeniden denemek aynı sonucu verecek hatalar: `requestId` korunur. Kalıcı hatalarda yeni istek gerekir. */
export function isPermanentTenantError(code: string | undefined): boolean {
  return code === 'functions/resource-exhausted' || code === 'functions/invalid-argument';
}
