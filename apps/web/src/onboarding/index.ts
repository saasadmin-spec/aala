import { useStore } from 'zustand';
import { todayIstanbul } from '@suru/domain';
import { authStore } from '../auth';
import {
  createOnboardingStore,
  type OnboardingActions,
  type OnboardingState,
} from './onboardingStore';

/** Onboarding taslağı yalnızca bellekte tutulur (iş verisi `localStorage`'a yazılmaz). */
export const onboardingStore = createOnboardingStore({
  createTenant: (answers, consent) => authStore.getState().createTenant(answers, consent),
  today: () => todayIstanbul(new Date()),
});

export function useOnboarding<T>(selector: (s: OnboardingState & OnboardingActions) => T): T {
  return useStore(onboardingStore, selector);
}
