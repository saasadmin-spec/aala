import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { MemberDocSchema } from '@suru/domain';
import { logger, setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { adminClaimsStore, adminTenantStore, adminUserFlagStore } from './adapters';
import { createTenantCore } from './core/createTenant';
import { syncMemberClaims } from './core/syncMemberClaims';
import { TenantError } from './core/types';

// Bölge, Firestore konumuyla aynı olmalı (K003).
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 });

const app = initializeApp();
const db = getFirestore(app);
const auth = getAuth(app);

/** İşletme oluşturma (K009). TODO: App Check zorunluluğu (`enforceAppCheck`) Faz 04 öncesi açılacak. */
export const createTenant = onCall(async (request) => {
  try {
    return await createTenantCore(
      { store: adminTenantStore(db), claims: adminClaimsStore(auth), now: () => new Date() },
      request.auth?.uid,
      request.data,
    );
  } catch (e) {
    if (e instanceof TenantError) throw new HttpsError(e.code, e.message);
    logger.error('createTenant başarısız', e);
    throw new HttpsError('internal', 'İşletme oluşturulamadı');
  }
});

/** Üyelik değişince custom claims `{ t: { [tenantId]: role } }` güncellenir. */
export const onMemberWrite = onDocumentWritten(
  'tenants/{tenantId}/members/{uid}',
  async (event) => {
    const { tenantId, uid } = event.params;
    const afterData = event.data?.after.data();
    const parsed = afterData ? MemberDocSchema.safeParse(afterData) : undefined;
    if (afterData && !parsed?.success) {
      logger.error('Geçersiz üye dokümanı; claim güncellenmedi', { tenantId, uid });
      return;
    }
    const outcome = await syncMemberClaims(
      { claims: adminClaimsStore(auth), flags: adminUserFlagStore(db) },
      tenantId,
      uid,
      parsed?.success ? parsed.data : undefined,
    );
    if (outcome === 'overflow') logger.warn('Claims boyut sınırı aşıldı', { tenantId, uid });
  },
);
