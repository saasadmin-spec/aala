import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  applyOnboarding,
  clearStepAnswers,
  isSkippable,
  isStepComplete,
  nextStep,
  previousStep,
  stepProgress,
  type ConsentInput,
  type ISODate,
  type MessageLine,
  type OnboardingAnswers,
  type OnboardingStepId,
  type StepProgress,
} from '@suru/domain';
import { patchAnswers, withMeasurement, withMilkings } from './answerOps';
import { CONSENT_TEXT_VERSION } from './consent';

export interface OnboardingDeps {
  /** `authStore.createTenant`: başarıda işletme kimliği, hata/çevrimdışı durumda `null`. */
  createTenant: (answers: OnboardingAnswers, consent: ConsentInput) => Promise<string | null>;
  today: () => ISODate;
}

export interface OnboardingState {
  step: OnboardingStepId;
  answers: OnboardingAnswers;
  kvkkAccepted: boolean;
  audioStorage: boolean;
  submitting: boolean;
  tenantId: string | null;
  summaryLines: MessageLine[];
}

export interface OnboardingActions {
  setAnswers(patch: OnboardingAnswers): void;
  /** Günlük sağım sayısı seçilince saatler varsayılanla doldurulur (kullanıcı değiştirir). */
  chooseMilkings(count: 2 | 3): void;
  /** Ölçer seçilince test günü sıklığı varsayılanla (ayda 2) doldurulur. */
  chooseMeasurement(kind: NonNullable<OnboardingAnswers['milkMeasurement']>): void;
  setKvkkAccepted(v: boolean): void;
  setAudioStorage(v: boolean): void;
  canContinue(): boolean;
  canSkip(): boolean;
  progress(): StepProgress;
  /** "Devam": yasal adımda gönderir, diğerlerinde bir sonraki adıma geçer. */
  next(): Promise<boolean>;
  skip(): void;
  back(): void;
}

export type OnboardingStore = StoreApi<OnboardingState & OnboardingActions>;

const FIRST: OnboardingStepId = 'welcome';

export function createOnboardingStore(deps: OnboardingDeps): OnboardingStore {
  return createStore<OnboardingState & OnboardingActions>()((set, get) => {
    const goTo = (step: OnboardingStepId | undefined) => {
      if (step) set({ step });
    };

    return {
      step: FIRST,
      answers: {},
      kvkkAccepted: false,
      audioStorage: false,
      submitting: false,
      tenantId: null,
      summaryLines: [],

      setAnswers: (patch) => set({ answers: patchAnswers(get().answers, patch) }),
      chooseMilkings: (count) => set({ answers: withMilkings(get().answers, count) }),
      chooseMeasurement: (kind) => set({ answers: withMeasurement(get().answers, kind) }),

      setKvkkAccepted: (v) => set({ kvkkAccepted: v }),
      setAudioStorage: (v) => set({ audioStorage: v }),

      canContinue() {
        const { step, answers, kvkkAccepted, submitting } = get();
        if (submitting) return false;
        if (step === 'legal') return kvkkAccepted;
        return isStepComplete(step, answers);
      },

      canSkip() {
        const { step, submitting } = get();
        return !submitting && isSkippable(step);
      },

      progress() {
        const { answers, step } = get();
        return stepProgress(answers, step);
      },

      async next() {
        const { step, answers } = get();
        if (!get().canContinue()) return false;
        if (step !== 'legal') {
          goTo(nextStep(answers, step));
          return true;
        }
        set({ submitting: true });
        const tenantId = await deps.createTenant(answers, {
          kvkkAccepted: true,
          textVersion: CONSENT_TEXT_VERSION,
          audioStorage: get().audioStorage,
        });
        if (tenantId === null) {
          set({ submitting: false }); // cevaplar korunur; hata `authStore.error`'da
          return false;
        }
        const result = applyOnboarding(answers, deps.today());
        set({ submitting: false, tenantId, summaryLines: result.summaryLines, step: 'summary' });
        return true;
      },

      skip() {
        const { step, answers } = get();
        if (!get().canSkip()) return;
        const cleared = clearStepAnswers(answers, step);
        set({ answers: cleared });
        goTo(nextStep(cleared, step));
      },

      back() {
        const { step, answers, submitting, tenantId } = get();
        if (submitting || tenantId !== null) return; // işletme oluştuktan sonra geri dönülmez
        goTo(previousStep(answers, step));
      },
    };
  });
}
