import { useCallback, useEffect, useState } from 'react';
import { can, type EquipmentRecord } from '@suru/domain';
import { useAuth } from '../auth';
import { readEquipmentList } from '../data/equipment';
import { reportFailure, useRecords } from '../data/useRecords';
import { db } from '../firebase/client';

/** Ekipman ekranlarının ortak verisi; canlı dinleyici yok, işlemden sonra yeniden okunur. */
export function useEquipment() {
  const tenantId = useAuth((s) => s.activeTenantId);
  const role = useAuth((s) => s.memberships.find((m) => m.tenantId === s.activeTenantId)?.role);
  const records = useRecords();
  const [list, setList] = useState<EquipmentRecord[]>();

  const reload = useCallback(() => {
    if (tenantId) readEquipmentList(db, tenantId).then(setList, reportFailure);
  }, [tenantId]);
  useEffect(reload, [reload]);

  /** Sunucu onayı beklenmez (çevrimdışı); liste yerel yazmayla hemen yenilenir. */
  const run = async (work: Promise<{ server: Promise<void> }>) => {
    try {
      const { server } = await work;
      server.catch(reportFailure);
      reload();
    } catch (e) {
      reportFailure(e);
    }
  };

  return {
    list,
    run,
    records,
    canManage: !!role && can(role, 'equipment.createDelete'),
    canRecord: role === 'owner' || role === 'manager' || role === 'worker',
  };
}
