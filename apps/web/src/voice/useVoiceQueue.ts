import { useCallback, useEffect, useState } from 'react';
import { useOnline } from '../data/useOnline';
import { allClips, deleteClip, putClip, type QueuedClip } from './queue';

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
