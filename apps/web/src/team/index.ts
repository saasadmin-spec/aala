import { useStore } from 'zustand';
import { firebaseTeamService } from './firebaseTeamService';
import { createTeamStore, type TeamActions, type TeamState } from './teamStore';

export const teamStore = createTeamStore({
  service: firebaseTeamService,
  origin: () => window.location.origin,
});

export function useTeam<T>(selector: (s: TeamState & TeamActions) => T): T {
  return useStore(teamStore, selector);
}
