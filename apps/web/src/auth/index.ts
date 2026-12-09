import { useStore } from 'zustand';
import { createAuthStore, type AuthActions, type AuthState } from './authStore';
import { firebaseAuthService } from './firebaseAuthService';

/** Uygulama genelinde tek oturum deposu. Ekranlar `useAuth(selector)` ile okur (Faz 01c). */
export const authStore = createAuthStore(firebaseAuthService, {
  newId: () => crypto.randomUUID(),
  sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
});

export function useAuth<T>(selector: (s: AuthState & AuthActions) => T): T {
  return useStore(authStore, selector);
}
