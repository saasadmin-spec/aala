import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  DEFAULT_MILKING_TIMES,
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

      setAnswers(patch) {
        const answers: OnboardingAnswers = { ...get().answers };
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined) delete answers[k as keyof OnboardingAnswers];
          else (answers as Record<string, unknown>)[k] = v;
        }
        set({ answers });
      },

      chooseMilkings(count) {
        const { answers } = get();
        const keep = answers.milkingTimes?.length === count ? answers.milkingTimes : undefined;
        set({
          answers: {
            ...answers,
            milkingsPerDay: count,
            milkingTimes: keep ?? [...DEFAULT_MILKING_TIMES[count]],
          },
        });
      },

      chooseMeasurement(kind) {
        const { answers } = get();
        const meter = kind === 'mechanical_meter' || kind === 'electronic_meter';
        const next: OnboardingAnswers = { ...answers, milkMeasurement: kind };
        if (meter) next.testDayFrequency = answers.testDayFrequency ?? 'twice_monthly';
        else delete next.testDayFrequency;
        set({ answers: next });
      },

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
