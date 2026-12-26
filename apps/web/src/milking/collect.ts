import type { VoiceAction } from '@suru/ai';
import { addMeasurements, type Measurement } from '@suru/domain';

/** Modele giden bağlam notu: sayılar süt ölçümüdür. */
export const MILKING_NOTES = [
  'Sağım modu açık: söylenen sayılar süt ölçümüdür (litre). Hayvan ve sayı milk_session olarak yazılır.',
  'Bu modda ad listede yoksa ya da birden çok hayvana uyuyorsa clarify KULLANMA: adı söylendiği gibi animalRef alanına yaz; kullanıcı hayvanı sonra seçer.',
] as const;

export interface Unmatched {
  id: number;
  ref: string;
  liters: number;
}

export interface Collected {
  measurements: Measurement[];
  /** Hayvanı bulunamayan ölçümler; kullanıcı seçer. */
  unmatched: Unmatched[];
  /** Sağım ölçümü çıkmayan ifadeler; kullanıcı yeniden söyler. */
  ignored: { id: number; text: string }[];
  nextId: number;
}

export const EMPTY_COLLECTED: Collected = {
  measurements: [],
  unmatched: [],
  ignored: [],
  nextId: 1,
};

/** Bir ses parçasının önerilerini oturuma ekler (saf). Hiçbir şey kaydedilmez. */
export function collect(state: Collected, actions: readonly VoiceAction[]): Collected {
  let { measurements, nextId } = state;
  const unmatched = [...state.unmatched];
  const ignored = [...state.ignored];
  for (const action of actions) {
    let used = false;
    if (action.kind === 'record')
      for (const item of action.items) {
        if (item.draft.type !== 'milk_session') continue;
        const said = (item.draft.payload as { measurements?: Measurement[] }).measurements ?? [];
        measurements = addMeasurements(measurements, said);
        used ||= said.length > 0;
        for (const u of item.unknown)
          if (u.liters !== undefined) {
            unmatched.push({ id: nextId++, ref: u.ref, liters: u.liters });
            used = true;
          }
      }
    if (!used)
      ignored.push({ id: nextId++, text: 'transcript' in action ? action.transcript : '' });
  }
  return { measurements, unmatched, ignored, nextId };
}

/** Eşleşmeyen ölçümü seçilen ineğe bağlar. */
export function assignUnmatched(state: Collected, id: number, animalId: string): Collected {
  const found = state.unmatched.find((u) => u.id === id);
  if (!found) return state;
  return {
    ...state,
    measurements: addMeasurements(state.measurements, [{ animalId, liters: found.liters }]),
    unmatched: state.unmatched.filter((u) => u.id !== id),
  };
}

export const dropEntry = (state: Collected, id: number): Collected => ({
  ...state,
  unmatched: state.unmatched.filter((u) => u.id !== id),
  ignored: state.ignored.filter((u) => u.id !== id),
});
