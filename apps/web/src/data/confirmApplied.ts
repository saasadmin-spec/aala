import type { CommitMarker } from '@suru/domain';

/** Sunucudan (önbellekten değil) okur; doküman yoksa `undefined`. */
export type ServerRead = (path: string) => Promise<Record<string, unknown> | undefined>;

const MAX_DELAY_MS = 30_000;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Reddedilen batch aslında daha önce yazılmış mı? (K028) Bağlantı yoksa bilinene kadar bekler:
 * bilmeden "kaydedilemedi" demek kullanıcıya kaydı iki kez girdirir.
 */
export async function confirmApplied(
  marker: CommitMarker,
  read: ServerRead,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<boolean> {
  for (let delay = 1000; ; delay = Math.min(delay * 2, MAX_DELAY_MS)) {
    try {
      const data = await read(marker.path);
      if (!data) return false;
      return Object.entries(marker.fields ?? {}).every(([key, value]) => data[key] === value);
    } catch (e) {
      if ((e as { code?: string }).code !== 'unavailable') return false;
      await wait(delay);
    }
  }
}
