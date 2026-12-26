import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { MemberDocSchema, type Role } from '@suru/domain';
import { logger, setGlobalOptions } from 'firebase-functions/v2';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { randomBytes } from 'node:crypto';
import {
  adminClaimsStore,
  adminDigestStore,
  fcmSender,
  adminInviteStore,
  adminTenantStore,
  adminUsageStore,
  adminUserFlagStore,
} from './adapters';
import { aiProvider, dailyLimit, dailyPhotoLimit } from './ai';
import { createTenantCore } from './core/createTenant';
import { acceptInviteCore, createInviteCore, type InviteDeps } from './core/invites';
import { interpretPhotoCore } from './core/interpretPhoto';
import { interpretVoiceCore } from './core/interpretVoice';
import { sendDigestsCore } from './core/sendDigests';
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

const inviteDeps = (): InviteDeps => ({
  store: adminInviteStore(db),
  claims: adminClaimsStore(auth),
  now: () => new Date(),
  newCode: () => randomBytes(16).toString('base64url'),
});

/** Davet oluşturur (yalnızca owner). Kod yalnızca bu yanıtta döner. */
export const createInvite = onCall(async (request) => {
  try {
    return await createInviteCore(inviteDeps(), request.auth?.uid, request.data);
  } catch (e) {
    if (e instanceof TenantError) throw new HttpsError(e.code, e.message);
    logger.error('createInvite başarısız', e);
    throw new HttpsError('internal', 'Davet oluşturulamadı');
  }
});

/** Daveti kabul eder: üyelik + davetin silinmesi tek transaction, claim hemen yazılır. */
export const acceptInvite = onCall(async (request) => {
  try {
    return await acceptInviteCore(inviteDeps(), request.auth?.uid, request.data);
  } catch (e) {
    if (e instanceof TenantError) throw new HttpsError(e.code, e.message);
    logger.error('acceptInvite başarısız', e);
    throw new HttpsError('internal', 'Davet kabul edilemedi');
  }
});

/** Sesli ifadeyi yorumlar; öneri döner, iş verisi yazmaz (Faz 06, K027). */
export const interpretVoice = onCall({ timeoutSeconds: 60, memory: '512MiB' }, async (request) => {
  try {
    const caller = request.auth && {
      uid: request.auth.uid,
      tenants: (request.auth.token.t ?? {}) as Record<string, unknown>,
    };
    return await interpretVoiceCore(
      { provider: aiProvider(), usage: adminUsageStore(db), dailyLimit, now: () => new Date() },
      caller,
      request.data,
    );
  } catch (e) {
    if (e instanceof TenantError) throw new HttpsError(e.code, e.message);
    logger.error('interpretVoice başarısız', e);
    throw new HttpsError('internal', 'Ses yorumlanamadı');
  }
});

/** Fotoğrafı okur; öneri döner, iş verisi yazmaz ve görseli saklamaz (Faz 07). */
export const interpretPhoto = onCall({ timeoutSeconds: 60, memory: '512MiB' }, async (request) => {
  try {
    const caller = request.auth && {
      uid: request.auth.uid,
      tenants: (request.auth.token.t ?? {}) as Record<string, unknown>,
    };
    return await interpretPhotoCore(
      {
        provider: aiProvider(),
        usage: adminUsageStore(db),
        dailyLimit: dailyPhotoLimit,
        now: () => new Date(),
      },
      caller,
      request.data,
    );
  } catch (e) {
    if (e instanceof TenantError) throw new HttpsError(e.code, e.message);
    logger.error('interpretPhoto başarısız', e);
    throw new HttpsError('internal', 'Fotoğraf okunamadı');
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

/** Sabah bildirimi (Faz 09). Tek Cloud Scheduler işi; yalnızca saati gelen kullanıcılar okunur. */
export const sendDigests = onSchedule(
  { schedule: '*/30 * * * *', timeZone: 'Europe/Istanbul', maxInstances: 1 },
  async () => {
    const result = await sendDigestsCore({
      store: adminDigestStore(db),
      roles: async (uid) =>
        ((await auth.getUser(uid)).customClaims?.t ?? {}) as Record<string, Role>,
      send: fcmSender(getMessaging(app)),
      now: () => new Date(),
    });
    logger.info('sendDigests', result);
  },
);
