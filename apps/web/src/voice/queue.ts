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

const STORE = 'clips';

function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('suru-voice', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: 'id' });
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction(STORE, mode);
      const request = work(tx.objectStore(STORE));
      tx.oncomplete = () => {
        db.close();
        resolve(request.result);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}

export const putClip = (item: QueuedClip) => run('readwrite', (s) => s.put(item));
export const deleteClip = (id: string) => run('readwrite', (s) => s.delete(id));
export const allClips = () => run('readonly', (s) => s.getAll() as IDBRequest<QueuedClip[]>);
