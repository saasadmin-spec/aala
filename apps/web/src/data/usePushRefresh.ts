import { useEffect } from 'react';
import { useAuth } from '../auth';
import { db } from '../firebase/client';
import { refreshPushDevice } from './push';

/** FCM anahtarı zamanla değişebilir; bildirim açık cihazda açılışta tazelenir. */
export function usePushRefresh(): void {
  const userId = useAuth((s) => s.user?.uid);
  useEffect(() => {
    if (userId) void refreshPushDevice(db, userId).catch((e) => console.error('[bildirim]', e));
  }, [userId]);
}
