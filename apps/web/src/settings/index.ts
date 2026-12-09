import { useStore } from 'zustand';
import { todayIstanbul } from '@suru/domain';
import { firebaseProfileService } from './firebaseProfileService';
import { createProfileEditStore, type ProfileActions, type ProfileState } from './profileEditStore';

export const profileEditStore = createProfileEditStore({
  service: firebaseProfileService,
  today: () => todayIstanbul(new Date()),
});

export function useProfileEdit<T>(selector: (s: ProfileState & ProfileActions) => T): T {
  return useStore(profileEditStore, selector);
}
