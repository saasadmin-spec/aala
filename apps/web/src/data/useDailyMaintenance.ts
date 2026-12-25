import { useEffect } from 'react';
import { can, todayIstanbul, type Role } from '@suru/domain';
import { db } from '../firebase/client';
import { runDailyMaintenance } from './dailyMaintenance';

/** Yalnızca "bugün yapıldı" işareti (iş verisi değil); yoksa en kötü ihtimalle tekrar okunur. */
const key = (tenantId: string) => `suru.maintained.${tenantId}`;

export function useDailyMaintenance(tenantId: string | null, role: Role | undefined): void {
  useEffect(() => {
    if (!tenantId || !role) return;
    let running = false;
    const run = async () => {
      const today = todayIstanbul(new Date());
      try {
        if (running || window.localStorage.getItem(key(tenantId)) === today) return;
        running = true;
        const done = await runDailyMaintenance({
          db,
          tenantId,
          canWrite: can(role, 'event.write'),
        });
        if (done) window.localStorage.setItem(key(tenantId), today);
      } catch (e) {
        // Sessizce tekrar denenir; kayıt akışını engellemez.
        console.error('[bakım]', e);
      } finally {
        running = false;
      }
    };
    void run();
    // Bağlantı gelince ve uygulama öne alınınca yeniden dene.
    const again = () => void run();
    window.addEventListener('online', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      window.removeEventListener('online', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, [tenantId, role]);
}
