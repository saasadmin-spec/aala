import { useEffect, useState } from 'react';
import { doc, getDoc, getDocFromCache } from 'firebase/firestore';
import { FeaturesSchema, type Features } from '@suru/domain';
import { useAuth } from '../auth';
import { db } from '../firebase/client';
import { countReads } from '../firebase/readCounter';

/** Okunamazsa (çevrimdışı, önbellek boş) süt ekranları açık kalır: kayıt engellenmez. */
const FALLBACK: Pick<Features, 'milking' | 'milkingMode'> = { milking: true, milkingMode: true };

/** Tenant özellik bayrakları. Önce önbellek: ana ekran her açılışta okuma harcamaz. */
export function useFeatures(): Pick<Features, 'milking' | 'milkingMode'> | undefined {
  const tenantId = useAuth((s) => s.activeTenantId);
  const [loaded, setLoaded] = useState<{ tenantId: string; features: typeof FALLBACK }>();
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
      .then((data) => FeaturesSchema.safeParse(data?.features))
      .then((r) => setLoaded({ tenantId, features: r.success ? r.data : FALLBACK }))
      .catch(() => setLoaded({ tenantId, features: FALLBACK }));
  }, [tenantId]);
  return loaded?.tenantId === tenantId ? loaded?.features : undefined;
}
