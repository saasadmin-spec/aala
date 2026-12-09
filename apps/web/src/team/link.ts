import { InviteCodeSchema } from '@suru/domain';

/** Davet bağlantısı: `/davet/{tenantId}/{kod}`. Kod gizli anahtardır (K020). */
export function invitePath(tenantId: string, code: string): string {
  return `/davet/${encodeURIComponent(tenantId)}/${code}`;
}

export function buildInviteLink(origin: string, tenantId: string, code: string): string {
  return `${origin}${invitePath(tenantId, code)}`;
}

/** Yol parametrelerinden geçerli bir davet çıkarır; kod biçimi bozuksa `null`. */
export function parseInviteParams(
  tenantId: string | undefined,
  code: string | undefined,
): { tenantId: string; code: string } | null {
  if (!tenantId || !code || !InviteCodeSchema.safeParse(code).success) return null;
  return { tenantId, code };
}

/** `2026-12-16T08:00:00+03:00` → `16.12.2026` (metin işlemi; `Date` aritmetiği yok). */
export function formatDateTr(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return y && m && d ? `${d}.${m}.${y}` : iso;
}

// Giriş akışı sırasında davet yolunu hatırlamak için (iş verisi değildir; e-posta anahtarı gibi).
const PENDING_KEY = 'suru.pendingInvite';

export function readPendingInvite(): string | null {
  try {
    const v = window.localStorage.getItem(PENDING_KEY);
    return v && v.startsWith('/davet/') ? v : null;
  } catch {
    return null;
  }
}
export function writePendingInvite(path: string | null): void {
  try {
    if (path === null) window.localStorage.removeItem(PENDING_KEY);
    else window.localStorage.setItem(PENDING_KEY, path);
  } catch {
    /* gizli sekme: kullanıcı bağlantıyı yeniden açar */
  }
}
