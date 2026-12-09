import { initializeApp, getApps } from 'firebase/app';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

const env = import.meta.env;

export const app =
  getApps()[0] ??
  initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID || 'demo-suru',
    storageBucket:
      env.VITE_FIREBASE_STORAGE_BUCKET ||
      (env.VITE_USE_EMULATORS === 'true' ? 'demo-suru.appspot.com' : undefined),
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  });

/** Kalıcı yerel önbellek + çoklu sekme (çevrimdışı önce, CLAUDE.md ilke 5). */
export const db: Firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (env.VITE_USE_EMULATORS === 'true') {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

let storageInstance: FirebaseStorage | undefined;
/** Storage ilk kullanımda oluşturulur: kova tanımlı değilse yalnızca logo gibi özellikler hata verir, uygulama açılır. */
export function getStorageInstance(): FirebaseStorage {
  if (!storageInstance) {
    storageInstance = getStorage(app);
    if (env.VITE_USE_EMULATORS === 'true')
      connectStorageEmulator(storageInstance, '127.0.0.1', 9199);
  }
  return storageInstance;
}
