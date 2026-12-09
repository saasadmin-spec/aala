import { createHash } from 'node:crypto';
import {
  INVITE_TTL_DAYS,
  InviteCodeSchema,
  InviteDocSchema,
  InviteRoleSchema,
  MAX_MEMBERS,
  MAX_OPEN_INVITES,
  MemberDocSchema,
  UserDocSchema,
  applyMembership,
  isInviteExpired,
  timestampIstanbul,
  type Role,
} from '@suru/domain';
import { z } from 'zod';
import { TenantError, type ClaimsStore, type InviteStore, type WriteOp } from './types';

export interface InviteDeps {
  store: InviteStore;
  claims: ClaimsStore;
  now: () => Date;
  /** Üretimde `crypto.randomBytes(16)` → base64url; testte sabit. */
  newCode: () => string;
}

const DAY_MS = 86_400_000;
const TenantIdSchema = z.string().trim().min(1).max(64);

/** Doküman kimliği: kodun SHA-256 özeti. Kodun kendisi hiçbir yerde saklanmaz. */
export function inviteIdFor(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? 'Geçersiz girdi';

// ── Davet oluştur ───────────────────────────────────────────────────────────────────────
export const CreateInviteInputSchema = z
  .object({ tenantId: TenantIdSchema, role: InviteRoleSchema })
  .strict();

export interface CreateInviteResult {
  /** Yalnızca bu yanıtta döner; bağlantı `/davet/{tenantId}/{code}` olarak paylaşılır. */
  code: string;
  expiresAt: string;
}

export async function createInviteCore(
  deps: InviteDeps,
  uid: string | undefined,
  rawInput: unknown,
): Promise<CreateInviteResult> {
  if (!uid) throw new TenantError('unauthenticated', 'Oturum açmanız gerekiyor');
  const parsed = CreateInviteInputSchema.safeParse(rawInput);
  if (!parsed.success) throw new TenantError('invalid-argument', firstIssue(parsed.error));
  const { tenantId, role } = parsed.data;
  const nowDate = deps.now();
  const now = timestampIstanbul(nowDate);
  // Türkiye'de yaz saati yok (+03:00 sabit): süre salt milisaniye toplamıdır, biyolojik tarih değildir.
  const expiresAt = timestampIstanbul(new Date(nowDate.getTime() + INVITE_TTL_DAYS * DAY_MS));
  const code = deps.newCode();
  if (!InviteCodeSchema.safeParse(code).success) throw new Error('Davet kodu üretilemedi');
  const inviteId = inviteIdFor(code);

  return deps.store.transact({ uid, tenantId, inviteId, now }, (s) => {
    // Üyelik doküman üzerinden doğrulanır (claim değil); başka işletme için de aynı hata.
    if (!s.tenantExists || s.caller?.role !== 'owner') {
      throw new TenantError('permission-denied', 'Bu işlem için işletme sahibi olmalısınız');
    }
    if (s.memberCount >= MAX_MEMBERS) {
      throw new TenantError('resource-exhausted', `En fazla ${MAX_MEMBERS} üye olabilir`);
    }
    if (s.openInviteCount >= MAX_OPEN_INVITES) {
      throw new TenantError(
        'resource-exhausted',
        `En fazla ${MAX_OPEN_INVITES} açık davet olabilir`,
      );
    }
    const doc = InviteDocSchema.parse({ role, createdBy: uid, createdAt: now, expiresAt });
    return {
      ops: [{ path: `tenants/${tenantId}/invites/${inviteId}`, data: doc, mode: 'create' }],
      result: { code, expiresAt },
    };
  });
}

// ── Daveti kabul et ─────────────────────────────────────────────────────────────────────
export const AcceptInviteInputSchema = z
  .object({
    tenantId: TenantIdSchema,
    code: InviteCodeSchema,
    displayName: z.string().trim().min(1).max(100).optional(),
    email: z.string().trim().max(200).optional(),
  })
  .strict();

export interface AcceptInviteResult {
  tenantId: string;
  role: Role;
  /** Kullanıcı zaten üyeydi; hiçbir şey değişmedi (rolü düşürülmez, davet tüketilmez). */
  existing: boolean;
}

export async function acceptInviteCore(
  deps: InviteDeps,
  uid: string | undefined,
  rawInput: unknown,
): Promise<AcceptInviteResult> {
  if (!uid) throw new TenantError('unauthenticated', 'Oturum açmanız gerekiyor');
  const parsed = AcceptInviteInputSchema.safeParse(rawInput);
  if (!parsed.success) throw new TenantError('invalid-argument', firstIssue(parsed.error));
  const { tenantId, code, displayName, email } = parsed.data;
  const now = timestampIstanbul(deps.now());

  // Claims sınırı: üyelik yazılmadan önce kontrol edilir (yarım kalan kabul olmasın).
  const current = (await deps.claims.getClaims(uid)) ?? undefined;
  const t = (current?.t ?? {}) as Record<string, unknown>;
  if (!(tenantId in t) && applyMembership(current, tenantId, 'manager').overflow) {
    throw new TenantError('resource-exhausted', 'Çok fazla işletmeye üyesiniz');
  }

  const result = await deps.store.transact(
    { uid, tenantId, inviteId: inviteIdFor(code), now },
    (s): { ops: WriteOp[]; result: AcceptInviteResult } => {
      if (s.caller) {
        return { ops: [], result: { tenantId, role: s.caller.role, existing: true } };
      }
      // Var olmayan işletme/davet aynı yanıtı verir (kod tahmini ipucu vermez).
      if (!s.tenantExists || !s.invite) {
        throw new TenantError('not-found', 'Davet geçerli değil');
      }
      if (isInviteExpired(s.invite, now)) {
        throw new TenantError('failed-precondition', 'Davetin süresi dolmuş');
      }
      if (s.memberCount >= MAX_MEMBERS) {
        throw new TenantError('resource-exhausted', `En fazla ${MAX_MEMBERS} üye olabilir`);
      }
      const base = `tenants/${tenantId}`;
      const member = MemberDocSchema.parse({
        role: s.invite.role,
        ...(displayName !== undefined && { displayName }),
        invitedBy: s.invite.createdBy,
        joinedAt: now,
      });
      const user = UserDocSchema.parse({
        ...(displayName !== undefined && { displayName }),
        ...(email !== undefined && email !== '' && { email }),
        ...((s.user?.preferredTenantId ?? undefined) === undefined && {
          preferredTenantId: tenantId,
        }),
        ownedTenantCount: s.user?.ownedTenantCount ?? 0, // kota sayacı sunucuya aittir
        createdAt: s.user?.createdAt ?? now,
      });
      return {
        ops: [
          { path: `${base}/members/${uid}`, data: member, mode: 'create' },
          { path: `${base}/invites/${inviteIdFor(code)}`, data: {}, mode: 'delete' },
          { path: `users/${uid}`, data: user, mode: 'merge' },
        ],
        result: { tenantId, role: s.invite.role, existing: false },
      };
    },
  );

  // İstemci token'ını hemen yenileyebilsin diye claim doğrudan yazılır; `onMemberWrite` tekrarlar.
  const update = applyMembership(current, tenantId, result.role);
  if (!update.overflow) await deps.claims.setClaims(uid, update.claims);
  return result;
}
