import { useCallback, useEffect, useRef, useState } from 'react';
import type { MilkingSlot } from '@suru/domain';
import { useOnline } from '../data/useOnline';
import { interpretClip, type HerdAnimal } from '../voice/interpret';
import { MILKING_NOTES } from '@suru/ai';
import { collect, EMPTY_COLLECTED, type Collected } from './collect';
import { milkClips, milkSessions, type MilkClip, type MilkSession } from './store';

type Start = Pick<MilkSession, 'date' | 'milking'>;

/** Açık oturum ve bekleyen ses parçaları; parçalar çevrimiçiyken sırayla yorumlanır. */
export function useMilkingSession(
  tenantId: string | undefined,
  userId: string | undefined,
  herd: readonly HerdAnimal[] | undefined,
  start: Start,
) {
  const id = `${tenantId}:${userId}`;
  const online = useOnline();
  const [session, setSession] = useState<MilkSession>();
  const [clips, setClips] = useState<MilkClip[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = useRef<MilkSession>();
  const busy = useRef(false);

  const write = useCallback((next: MilkSession | undefined) => {
    current.current = next;
    setSession(next);
  }, []);

  const reload = useCallback(async () => {
    const all = await milkClips.all();
    setClips(all.filter((c) => c.sessionId === id).sort((a, b) => a.createdAt - b.createdAt));
  }, [id]);

  useEffect(() => {
    void (async () => {
      try {
        write((await milkSessions.all()).find((s) => s.id === id));
        await reload();
      } catch (e) {
        console.error('[sağım oturumu]', e);
      }
      setLoaded(true);
    })();
  }, [id, reload, write]);

  const startRef = useRef(start);
  startRef.current = start;
  const open = useCallback(
    (): MilkSession =>
      current.current ?? {
        id,
        ...startRef.current,
        collected: EMPTY_COLLECTED,
        transcripts: [],
        toolCalls: [],
      },
    [id],
  );

  const update = useCallback(
    async (change: (s: MilkSession) => MilkSession) => {
      const next = change(open());
      write(next);
      await milkSessions.put(next);
    },
    [open, write],
  );

  const next = clips[0];
  useEffect(() => {
    if (!tenantId || !herd || !next || !online || failed || busy.current) return;
    busy.current = true;
    void (async () => {
      try {
        const { actions, toolCalls } = await interpretClip(tenantId, next.clip, herd, open().date, [
          ...MILKING_NOTES,
        ]);
        await update((s) => ({
          ...s,
          collected: collect(s.collected, actions),
          transcripts: [
            ...s.transcripts,
            ...actions.flatMap((a) => ('transcript' in a ? [a.transcript] : [])),
          ],
          toolCalls: [...s.toolCalls, ...toolCalls],
        }));
        await milkClips.remove(next.id);
      } catch (e) {
        console.error('[sağım]', e);
        setFailed(true);
      } finally {
        busy.current = false;
        await reload();
      }
    })();
  }, [tenantId, herd, next, online, failed, open, update, reload]);

  // Bağlantı geri gelince yeniden denenir.
  useEffect(() => setFailed(false), [online]);

  return {
    loaded,
    online,
    failed,
    date: session?.date ?? start.date,
    milking: session?.milking ?? start.milking,
    collected: session?.collected ?? EMPTY_COLLECTED,
    transcripts: session?.transcripts ?? [],
    toolCalls: session?.toolCalls ?? [],
    active: !!session || clips.length > 0,
    pending: clips.length,
    retry: () => setFailed(false),
    setMilking: (milking: MilkingSlot) => void update((s) => ({ ...s, milking })),
    setCollected: (change: (c: Collected) => Collected) =>
      void update((s) => ({ ...s, collected: change(s.collected) })),
    async add(clip: Blob) {
      if (!current.current) await update((s) => s);
      await milkClips.put({
        id: crypto.randomUUID(),
        sessionId: id,
        clip,
        createdAt: Date.now(),
      });
      await reload();
    },
    async skip() {
      if (next) await milkClips.remove(next.id);
      setFailed(false);
      await reload();
    },
    async reset() {
      write(undefined);
      await milkSessions.remove(id);
      await Promise.all(clips.map((c) => milkClips.remove(c.id)));
      await reload();
    },
  };
}
