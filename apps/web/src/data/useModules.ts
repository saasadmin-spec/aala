import { useEffect, useState } from 'react';
import { doc, getDoc, getDocFromCache } from 'firebase/firestore';
import { ModulesSchema, type Modules } from '@suru/domain';
import { useAuth } from '../auth';
import { db } from '../firebase/client';
import { countReads } from '../firebase/readCounter';

/** Tenant modül bayrakları. Önce önbellek; okunamazsa modül ekranları gizli kalır. */
export function useModules(): Modules | undefined {
  const tenantId = useAuth((s) => s.activeTenantId);
  const [loaded, setLoaded] = useState<{ tenantId: string; modules: Modules }>();
  useEffect(() => {
    if (!tenantId) return;
    const ref = doc(db, `tenants/${tenantId}`);
    const read = async () => {
      const cached = await getDocFromCache(ref).catch(() => undefined);
      if (cached?.exists()) return cached.data();
      const snap = await getDoc(ref);
      if (!snap.metadata.fromCache) countReads(1, 'tenants');
      return snap.data();
    };
    void read()
      .then((data) => ModulesSchema.safeParse(data?.modules))
      .then((r) => r.success && setLoaded({ tenantId, modules: r.data }))
      .catch(() => undefined);
  }, [tenantId]);
  return loaded?.tenantId === tenantId ? loaded.modules : undefined;
}
