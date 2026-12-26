import { InterpretRequestSchema, type AiProvider, type InterpretResponse } from '@suru/ai';
import { authorizeModelCall, type Caller, type UsageStore } from './authorize';
import { TenantError } from './types';

export interface InterpretDeps {
  provider: AiProvider;
  usage: UsageStore;
  dailyLimit: number;
  now: () => Date;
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
  await authorizeModelCall(deps, caller, req, 'voiceCalls');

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
