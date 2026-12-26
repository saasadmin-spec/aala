import { useMemo } from 'react';
import { create } from 'zustand';
import { useAuth } from '../auth';
import { db } from '../firebase/client';
import { queueUpload } from '../photo/uploads';
import { createRecordService } from './records';

/** Sunucunun reddettiği ya da hazırlanamayan kayıt kullanıcıya gösterilir (K005). */
export const useRecordError = create<{ failed: boolean; set: (failed: boolean) => void }>(
  (set) => ({ failed: false, set: (failed) => set({ failed }) }),
);

export const reportFailure = (e: unknown) => {
  console.error('[kayıt]', e);
  useRecordError.getState().set(true);
};

export function useRecords() {
  const tenantId = useAuth((s) => s.activeTenantId);
  const userId = useAuth((s) => s.user?.uid);
  return useMemo(
    () =>
      tenantId && userId
        ? createRecordService({ db, tenantId, userId, upload: queueUpload })
        : undefined,
    [tenantId, userId],
  );
}
