import { idbStore } from '../data/idbStore';

/**
 * Çevrimdışı ses kuyruğu (IndexedDB). Ses yalnızca işlenip onaylanana ya da reddedilene kadar
 * telefonda durur (CLAUDE.md: ses varsayılan olarak saklanmaz).
 */
export interface QueuedClip {
  id: string;
  tenantId: string;
  userId: string;
  clip: Blob;
  /** Kaydın günü: "dün" buna göre çözülür. */
  recordedOn: string;
  createdAt: number;
}

/** Bundan eski kayıt kendiliğinden işlenmez; kullanıcıya sorulur (docs/04). */
export const STALE_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

export const isStale = (item: Pick<QueuedClip, 'createdAt'>, now: number) =>
  now - item.createdAt > STALE_AFTER_MS;

/** Sırada kendiliğinden işlenecek kayıt: en eski, bayat olmayan, bu oturumda hata almamış. */
export function nextToProcess<T extends Pick<QueuedClip, 'id' | 'createdAt'>>(
  items: readonly T[],
  failed: ReadonlySet<string>,
  now: number,
): T | undefined {
  return [...items]
    .sort((a, b) => a.createdAt - b.createdAt)
    .find((i) => !failed.has(i.id) && !isStale(i, now));
}

const clips = idbStore<QueuedClip>('suru-voice', 'clips');
export const putClip = clips.put;
export const deleteClip = clips.remove;
export const allClips = clips.all;
