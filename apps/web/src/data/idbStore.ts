/** Tek depolu küçük IndexedDB erişimi (çevrimdışı ses ve fotoğraf kuyrukları). */
export function idbStore<T extends { id: string }>(database: string, store: string) {
  function run<R>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<R>) {
    return new Promise<R>((resolve, reject) => {
      const open = indexedDB.open(database, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(store, { keyPath: 'id' });
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction(store, mode);
        const request = work(tx.objectStore(store));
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
  return {
    put: (item: T) => run('readwrite', (s) => s.put(item)),
    remove: (id: string) => run('readwrite', (s) => s.delete(id)),
    all: () => run('readonly', (s) => s.getAll() as IDBRequest<T[]>),
  };
}
