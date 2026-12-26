import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useOnline } from '../data/useOnline';
import { interpretCapture } from './interpret';
import { photoQueue, type EarTagRead, type QueuedPhoto } from './queue';
import type { HerdAnimal } from '../voice/interpret';

/**
 * Bu kullanıcının bekleyen fotoğrafları. `items` toplu kurulumundur; `herd` verilirse okunmamışları
 * sırayla küpe olarak okutulur. `singles` ana ekranda tek tek, türü tanınarak okunur.
 */
export function usePhotoQueue(
  tenantId: string | undefined,
  userId: string | undefined,
  herd?: readonly HerdAnimal[],
) {
  const online = useOnline();
  const [items, setItems] = useState<QueuedPhoto[]>([]);
  const [failed, setFailed] = useState<unknown>();
  const busy = useRef(false);

  const reload = useCallback(async () => {
    try {
      const all = await photoQueue.all();
      setItems(
        all
          .filter((i) => i.tenantId === tenantId && i.userId === userId)
          .sort((a, b) => a.createdAt - b.createdAt),
      );
    } catch (e) {
      console.error('[foto kuyruğu]', e);
    }
  }, [tenantId, userId]);
  useEffect(() => void reload(), [reload]);

  const bulk = useMemo(() => items.filter((i) => !i.single), [items]);
  const singles = useMemo(() => items.filter((i) => i.single), [items]);
  const next = bulk.find((i) => !i.read);
  useEffect(() => {
    if (!tenantId || !herd || !next || !online || failed || busy.current) return;
    busy.current = true;
    void (async () => {
      try {
        const { action, toolCalls } = await interpretCapture(
          tenantId,
          { ...next, kind: 'ear_tag' },
          herd,
        );
        const read: EarTagRead =
          action.kind === 'ear_tag'
            ? {
                earTag: action.earTag,
                lowConfidence: action.confidence === 'low',
                name: action.name,
                toolCalls,
              }
            : { earTag: '', lowConfidence: true, toolCalls };
        await photoQueue.put({ ...next, read });
      } catch (e) {
        console.error('[foto]', e);
        setFailed(e);
      } finally {
        busy.current = false;
        await reload();
      }
    })();
  }, [tenantId, herd, next, online, failed, reload]);

  // Bağlantı geri gelince yeniden denenir.
  useEffect(() => setFailed(undefined), [online]);

  return {
    online,
    items: bulk,
    singles,
    failed,
    retry: () => setFailed(undefined),
    async add(
      capture: { image: Blob; audio?: Blob | undefined; recordedOn: string },
      single = false,
    ) {
      if (!tenantId || !userId) return;
      await photoQueue.put({
        ...capture,
        ...(single && { single }),
        id: crypto.randomUUID(),
        tenantId,
        userId,
        createdAt: Date.now(),
      });
      await reload();
    },
    async remove(ids: readonly string[]) {
      await Promise.all(ids.map((id) => photoQueue.remove(id)));
      await reload();
    },
  };
}
