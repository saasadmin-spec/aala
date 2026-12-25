import { useCallback, useEffect, useState } from 'react';
import { allClips, deleteClip, putClip, type QueuedClip } from './queue';

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

/** Bu kullanıcının bu işletmedeki bekleyen kayıtları. */
export function useVoiceQueue(tenantId: string | undefined, userId: string | undefined) {
  const online = useOnline();
  const [items, setItems] = useState<QueuedClip[]>([]);

  const reload = useCallback(async () => {
    try {
      const all = await allClips();
      setItems(all.filter((i) => i.tenantId === tenantId && i.userId === userId));
    } catch (e) {
      console.error('[ses kuyruğu]', e);
    }
  }, [tenantId, userId]);
  useEffect(() => void reload(), [reload]);

  return {
    online,
    items,
    async add(clip: Blob, recordedOn: string) {
      if (!tenantId || !userId) return;
      const id = crypto.randomUUID();
      await putClip({ id, tenantId, userId, clip, recordedOn, createdAt: Date.now() });
      await reload();
    },
    async remove(id: string) {
      // Listeden hemen çıkar: silme sürerken aynı kayıt yeniden işlenmesin.
      setItems((all) => all.filter((i) => i.id !== id));
      await deleteClip(id);
      await reload();
    },
  };
}
