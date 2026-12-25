import { PhotoRequestSchema, type PhotoReader, type PhotoResponse } from '@suru/ai';
import { authorizeModelCall, type Caller, type UsageStore } from './authorize';
import { TenantError } from './types';

export interface PhotoDeps {
  provider: PhotoReader;
  usage: UsageStore;
  dailyLimit: number;
  now: () => Date;
}

/**
 * Fotoğrafı modele okutur. Yalnızca öneri döner; iş verisi yazmaz (CLAUDE.md ilke 2).
 * Görsel saklanmaz ve günlüğe yazılmaz.
 */
export async function interpretPhotoCore(
  deps: PhotoDeps,
  caller: Caller | undefined,
  data: unknown,
): Promise<PhotoResponse> {
  if (!caller) throw new TenantError('unauthenticated', 'Giriş gerekli');
  const parsed = PhotoRequestSchema.safeParse(data);
  if (!parsed.success) throw new TenantError('invalid-argument', 'Geçersiz istek');
  const req = parsed.data;
  await authorizeModelCall(deps, caller, req, 'photoCalls');

  const result = await deps.provider.readPhoto({
    image: req.image,
    audio: req.audio,
    kind: req.kind,
    context: { today: req.recordedOn, animals: req.animals },
  });
  return {
    toolCalls: result.toolCalls,
    ...(result.usage && { usage: result.usage }),
    latencyMs: result.latencyMs,
  };
}
