import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  OnboardingAnswersSchema,
  applyOnboarding,
  getOnboardingSteps,
  resolveSettings,
  type Features,
  type ISODate,
  type MessageLine,
  type Modules,
  type OnboardingAnswers,
  type OnboardingStepId,
  type Settings,
  type TenantDoc,
} from '@suru/domain';
import { patchAnswers, withMeasurement, withMilkings } from '../onboarding/answerOps';

/** İstemcinin güncelleyebildiği alanlar (kurallar: owner, bu dört alan). */
export interface ProfileUpdate {
  profile: OnboardingAnswers;
  modules: Modules;
  features: Features;
  settings: Settings;
}

/** Firestore erişimi: testte sahte, üretimde `firebaseProfileService.ts`. */
export interface ProfileService {
  /** Doküman yoksa veya geçersizse `null`. Tek okuma, canlı dinleyici yok. */
  load(tenantId: string): Promise<TenantDoc | null>;
  save(tenantId: string, update: ProfileUpdate): Promise<void>;
  /** Küçültülmüş logoyu `tenants/{t}/logo` yoluna yazar (Storage kuralı: owner, ≤ 200 KB). */
  uploadLogo(tenantId: string, blob: Blob): Promise<void>;
  deleteLogo(tenantId: string): Promise<void>;
  /** Mevcut logonun gösterim adresi; yoksa/okunamazsa `null`. */
  logoUrl(tenantId: string): Promise<string | null>;
}

/** Logonun sabit Storage yolu; `profile.logoAssetPath` bunu işaret eder. */
export const logoPathFor = (tenantId: string): string => `tenants/${tenantId}/logo`;

/** Logo değişikliği Kaydet'e kadar bekler: yükleme/silme kayıtla birlikte yapılır. */
export type LogoChange = { kind: 'keep' } | { kind: 'replace'; blob: Blob } | { kind: 'remove' };

export type ProfilePhase = 'loading' | 'editing' | 'confirming' | 'saving' | 'saved' | 'error';
export type ProfileErrorKey = 'settings.profile.loadError' | 'settings.profile.saveError';

export interface ProfileState {
  phase: ProfilePhase;
  tenantId: string | null;
  current: TenantDoc | null;
  answers: OnboardingAnswers;
  logo: LogoChange;
  /** Kayıtlı logonun adresi (varsa); yeni seçilen logo arayüzde nesne adresiyle gösterilir. */
  logoUrl: string | null;
  /** Onay ekranında gösterilen değişiklik cümleleri. */
  changes: MessageLine[];
  error: ProfileErrorKey | null;
}

export interface ProfileActions {
  load(tenantId: string): Promise<void>;
  setAnswers(patch: OnboardingAnswers): void;
  setLogo(blob: Blob): void;
  removeLogo(): void;
  chooseMilkings(count: 2 | 3): void;
  chooseMeasurement(kind: NonNullable<OnboardingAnswers['milkMeasurement']>): void;
  /** Soru bölümleri (cevaba göre koşullu); yasal ve özet adımı yoktur. */
  sections(): OnboardingStepId[];
  canSave(): boolean;
  /** Değişiklik varsa onay ekranına geçer, yoksa doğrudan kaydeder. */
  review(): Promise<void>;
  cancelReview(): void;
  confirm(): Promise<void>;
}

export type ProfileEditStore = StoreApi<ProfileState & ProfileActions>;

export interface ProfileDeps {
  service: ProfileService;
  today: () => ISODate;
  /** Çevrimdışı iken kaydın sonsuza kadar beklememesi için (ms). */
  saveTimeoutMs?: number;
}

const initial: ProfileState = {
  phase: 'loading',
  tenantId: null,
  current: null,
  answers: {},
  logo: { kind: 'keep' },
  logoUrl: null,
  changes: [],
  error: null,
};

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}

export function createProfileEditStore(deps: ProfileDeps): ProfileEditStore {
  return createStore<ProfileState & ProfileActions>()((set, get) => {
    /** Cevaplardan yazılacak güncellemeyi üretir; ayarlar geçersizse `null`. */
    const compute = (): { update: ProfileUpdate; changes: MessageLine[] } | null => {
      const { current, answers } = get();
      if (!current) return null;
      const result = applyOnboarding(answers, deps.today(), current);
      try {
        // Mevcut ayarlar korunur; kapanan özelliğin eski ayarları silinmez.
        const settings = resolveSettings({ ...current.settings, ...result.settingsPatch });
        return {
          update: {
            profile: answers,
            modules: result.modules,
            features: result.features,
            settings,
          },
          changes: result.changes,
        };
      } catch {
        return null;
      }
    };

    const save = async () => {
      const { tenantId } = get();
      const computed = compute();
      if (!tenantId || !computed) return;
      set({ phase: 'saving', error: null });
      try {
        const { logo } = get();
        await withTimeout(
          (async () => {
            if (logo.kind === 'replace') await deps.service.uploadLogo(tenantId, logo.blob);
            await deps.service.save(tenantId, computed.update);
            // Kayıt başarılı olduktan sonra silinir: başarısız kayıtta işaret ve dosya birlikte kalır.
            if (logo.kind === 'remove') {
              await deps.service.deleteLogo(tenantId).catch(() => undefined);
            }
          })(),
          deps.saveTimeoutMs ?? 10_000,
        );
        set({ phase: 'saved' });
      } catch {
        set({ phase: 'error', error: 'settings.profile.saveError' });
      }
    };

    return {
      ...initial,

      async load(tenantId) {
        set({ ...initial, tenantId });
        try {
          const current = await deps.service.load(tenantId);
          if (!current) throw new Error('missing');
          set({ phase: 'editing', current, answers: { ...current.profile } });
          if (current.profile.logoAssetPath) {
            // Gösterim adresi sayfayı bekletmez; alınamazsa logo yokmuş gibi davranılır.
            void deps.service.logoUrl(tenantId).then(
              (logoUrl) => get().tenantId === tenantId && set({ logoUrl }),
              () => undefined,
            );
          }
        } catch {
          set({ phase: 'error', error: 'settings.profile.loadError' });
        }
      },

      setAnswers: (patch) => set({ answers: patchAnswers(get().answers, patch) }),
      setLogo: (blob) =>
        set({
          logo: { kind: 'replace', blob },
          answers: patchAnswers(get().answers, {
            logoAssetPath: logoPathFor(get().tenantId ?? ''),
          }),
        }),
      removeLogo: () =>
        set({
          logo: { kind: 'remove' },
          logoUrl: null,
          answers: patchAnswers(get().answers, { logoAssetPath: undefined }),
        }),
      chooseMilkings: (count) => set({ answers: withMilkings(get().answers, count) }),
      chooseMeasurement: (kind) => set({ answers: withMeasurement(get().answers, kind) }),

      sections: () =>
        getOnboardingSteps(get().answers).filter((s) => s !== 'legal' && s !== 'summary'),

      canSave() {
        const { phase, answers } = get();
        if (phase !== 'editing' && phase !== 'error') return false;
        if ((answers.farmName ?? '').trim().length === 0) return false;
        return OnboardingAnswersSchema.safeParse(answers).success && compute() !== null;
      },

      async review() {
        if (!get().canSave()) return;
        const computed = compute();
        if (!computed) return;
        if (computed.changes.length === 0) {
          await save();
          return;
        }
        set({ phase: 'confirming', changes: computed.changes, error: null });
      },

      cancelReview: () => set({ phase: 'editing', changes: [] }),

      async confirm() {
        if (get().phase !== 'confirming') return;
        await save();
      },
    };
  });
}
