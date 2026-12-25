import { InterpretRequestSchema, type AiProvider, type InterpretResponse } from '@suru/ai';
import { addDays, can, todayIstanbul, type Role } from '@suru/domain';
import { TenantError } from './types';

/** Çevrimdışı kuyrukta en çok bu kadar beklemiş kayıt yorumlanır. */
const MAX_AGE_DAYS = 30;

export interface UsageStore {
  /** Bugünkü sayaç sınırın altındaysa artırır ve true döner (tek transaction). */
  reserve(tenantId: string, day: string, limit: number): Promise<boolean>;
}

export interface InterpretDeps {
  provider: AiProvider;
  usage: UsageStore;
  dailyLimit: number;
  now: () => Date;
}

export interface Caller {
  uid: string;
  /** Rol claim'i: `{ [tenantId]: role }`. */
  tenants: Record<string, unknown>;
}

/**
 * Sesi modele yorumlatır. Yalnızca öneri döner; hiçbir iş verisi yazmaz (CLAUDE.md ilke 2).
 * Ses saklanmaz ve günlüğe yazılmaz.
 */
export async function interpretVoiceCore(
  deps: InterpretDeps,
  caller: Caller | undefined,
  data: unknown,
): Promise<InterpretResponse> {
  if (!caller) throw new TenantError('unauthenticated', 'Giriş gerekli');
  const parsed = InterpretRequestSchema.safeParse(data);
  if (!parsed.success) throw new TenantError('invalid-argument', 'Geçersiz istek');
  const req = parsed.data;
  const role = caller.tenants[req.tenantId] as Role | undefined;
  if (!role || !can(role, 'event.write'))
    throw new TenantError('permission-denied', 'Bu işletmede kayıt yetkiniz yok');

  const today = todayIstanbul(deps.now());
  if (req.recordedOn > today || req.recordedOn < addDays(today, -MAX_AGE_DAYS))
    throw new TenantError('invalid-argument', 'Kayıt tarihi geçersiz');
  if (!(await deps.usage.reserve(req.tenantId, today, deps.dailyLimit)))
    throw new TenantError('resource-exhausted', 'Bugünkü sesli kayıt sınırı doldu');

  const result = await deps.provider.interpret({
    audio: req.audio,
    context: { today: req.recordedOn, animals: req.animals, notes: req.notes },
  });
  return {
    toolCalls: result.toolCalls,
    ...(result.usage && { usage: result.usage }),
    latencyMs: result.latencyMs,
  };
}
