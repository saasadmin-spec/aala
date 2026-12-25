import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { idbStore } from '../data/idbStore';
import { getStorageInstance } from '../firebase/client';

/** Onaylanan kaydın fotoğrafı: bağlantı yoksa telefonda bekler. `id` Storage yoludur. */
const pending = idbStore<{ id: string; image: Blob }>('suru-upload', 'uploads');

export const photoUrl = (path: string) => getDownloadURL(ref(getStorageInstance(), path));

let running: Promise<void> | undefined;

/** Aynı anda tek yükleme turu: aynı dosya iki kez gönderilmez. */
export function flushUploads(): Promise<void> {
  running ??= flush().finally(() => (running = undefined));
  return running;
}

async function flush(): Promise<void> {
  for (const item of await pending.all()) {
    if (!navigator.onLine) return;
    try {
      await uploadBytes(ref(getStorageInstance(), item.id), item.image, {
        contentType: 'image/jpeg',
      });
      await pending.remove(item.id);
    } catch (e) {
      // Daha önce yüklendiyse kural ikinci yazmayı reddeder; dosya yerindeyse kuyruktan çıkar.
      const there = await photoUrl(item.id).then(
        () => true,
        () => false,
      );
      if (there) await pending.remove(item.id);
      else console.error('[fotoğraf yükleme]', e);
    }
  }
}

export async function queueUpload(path: string, image: Blob): Promise<void> {
  await pending.put({ id: path, image });
  void flushUploads();
}
