import { doc, getDoc, updateDoc, type Firestore } from 'firebase/firestore';
import { PUSH_DEVICE_LIMIT, PushSchema, timestampIstanbul, type Push } from '@suru/domain';
import { app } from '../firebase/client';
import { countReads, countWrites } from '../firebase/readCounter';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY;
/** Bu cihazın son yazılan anahtarı; değişmediyse açılışta yazma yapılmaz (iş verisi değildir). */
const SAVED = 'suru.pushDevice';

export type PushSupport = 'ready' | 'install' | 'denied' | 'unsupported' | 'unconfigured';

export interface PushEnv {
  ios: boolean;
  standalone: boolean;
  hasPush: boolean;
  permission: NotificationPermission;
  configured: boolean;
}

export function pushSupport(env: PushEnv): PushSupport {
  // iPhone'da web bildirimi yalnızca ana ekrana eklenmiş uygulamada vardır.
  if (env.ios && !env.standalone) return 'install';
  if (!env.hasPush) return 'unsupported';
  if (env.permission === 'denied') return 'denied';
  return env.configured ? 'ready' : 'unconfigured';
}

export const currentPushEnv = (): PushEnv => ({
  ios: /iPhone|iPad|iPod/.test(navigator.userAgent),
  standalone: window.matchMedia('(display-mode: standalone)').matches,
  hasPush: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  permission: 'Notification' in window ? Notification.permission : 'default',
  configured: !!VAPID_KEY,
});

export async function readPush(db: Firestore, uid: string): Promise<Push> {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.metadata.fromCache) countReads(1, 'users/{uid}');
  return PushSchema.safeParse(snap.data()?.push ?? {}).data ?? {};
}

async function deviceToken() {
  const { getMessaging, getToken } = await import('firebase/messaging');
  const token = await getToken(getMessaging(app), {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: await navigator.serviceWorker.ready,
  });
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const id = [...new Uint8Array(hash).slice(0, 10)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return { id, token };
}

const deviceFields = (id: string, token: string) => ({
  [`push.devices.${id}`]: { token, updatedAt: timestampIstanbul(new Date()) },
});

/**
 * Bu cihazda bildirimi açar. İzin isteği bir dokunuşa bağlı olmalı; çağıran düğme tıklamasıdır.
 * Sınır dolduysa en eski cihaz çıkarılır.
 */
export async function enablePush(db: Firestore, uid: string, slot: string, current: Push) {
  if ((await Notification.requestPermission()) !== 'granted') return false;
  const { id, token } = await deviceToken();
  const devices = { ...current.devices, [id]: { token, updatedAt: timestampIstanbul(new Date()) } };
  const keep = Object.entries(devices)
    .sort(([, a], [, b]) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, PUSH_DEVICE_LIMIT);
  countWrites(1, 'users');
  await updateDoc(doc(db, 'users', uid), {
    'push.slot': slot,
    'push.devices': Object.fromEntries(keep),
  });
  localStorage.setItem(SAVED, id);
  return true;
}

export async function setPushSlot(db: Firestore, uid: string, slot: string) {
  countWrites(1, 'users');
  if (slot === 'off') localStorage.removeItem(SAVED);
  await updateDoc(doc(db, 'users', uid), { 'push.slot': slot });
}

/** Açılışta: bildirim açık bir cihazda anahtar yenilendiyse kaydeder. */
export async function refreshPushDevice(db: Firestore, uid: string) {
  const saved = localStorage.getItem(SAVED);
  if (!saved || pushSupport(currentPushEnv()) !== 'ready' || Notification.permission !== 'granted')
    return;
  const { id, token } = await deviceToken();
  if (id === saved) return;
  countWrites(1, 'users');
  await updateDoc(doc(db, 'users', uid), deviceFields(id, token));
  localStorage.setItem(SAVED, id);
}
