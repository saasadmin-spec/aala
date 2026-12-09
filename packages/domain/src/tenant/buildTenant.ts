import type { ISODate } from '../date';
import { applyOnboarding } from '../onboarding/applyOnboarding';
import { buildSummary } from '../summary';
import { EquipmentSchema, type Equipment } from '../schemas/business';
import type { OnboardingAnswers } from '../schemas/onboarding';
import { OnboardingAnswersSchema } from '../schemas/onboarding';
import { resolveSettings } from '../schemas/settings';
import type { Summary } from '../schemas/summary';
import { SummarySchema } from '../schemas/summary';
import { TaskSchema, type Task } from '../schemas/task';
import {
  MemberDocSchema,
  TenantDocSchema,
  type ConsentInput,
  type MemberDoc,
  type TenantDoc,
} from '../schemas/tenant';

export interface BuildTenantInput {
  uid: string;
  displayName?: string;
  answers: OnboardingAnswers;
  consent: ConsentInput;
  today: ISODate;
  /** ISO zaman damgası (ofsetli). */
  now: string;
}

export interface BuiltTenant {
  tenant: TenantDoc;
  member: MemberDoc;
  summary: Summary;
  tasks: Task[];
  equipment: Equipment[];
}

/** Görev kimliği dedupeKey'den türetilir: aynı kurulum iki kez yazılırsa aynı doküman üzerine yazar. */
export function setupTaskId(dedupeKey: string): string {
  return dedupeKey.replace(/[^A-Za-z0-9_-]/g, '_');
}

/**
 * Onboarding cevaplarından işletmenin ilk dokümanlarını üretir (saf). Hepsi şemadan geçer;
 * çağıran (Cloud Function) bunları TEK batch'te yazar. Rol sunucuda `owner` atanır.
 */
export function buildTenant(input: BuildTenantInput): BuiltTenant {
  const answers = OnboardingAnswersSchema.parse(input.answers);
  const result = applyOnboarding(answers, input.today);

  const tasks: Task[] = result.setupCards.map((draft) =>
    TaskSchema.parse({ ...draft, id: setupTaskId(draft.dedupeKey), status: 'open' }),
  );
  const equipment: Equipment[] = result.equipmentDrafts.map((d) =>
    EquipmentSchema.parse({
      id: `eq-${d.type}`,
      type: d.type,
      name: d.name,
      aliases: d.aliases,
      active: true,
      maintenancePlans: d.maintenancePlans,
    }),
  );

  const tenant = TenantDocSchema.parse({
    profile: answers,
    modules: result.modules,
    features: result.features,
    settings: resolveSettings(result.settingsPatch),
    onboarding: {
      completedSteps: Object.entries(answers)
        .filter(([, v]) => v !== undefined)
        .map(([k]) => k)
        .sort(),
      skipped: tasks.map((t) => t.titleKey.replace(/\.title$/, '')),
      completedAt: input.now,
    },
    consent: {
      acceptedAt: input.now,
      textVersion: input.consent.textVersion,
      audioStorage: input.consent.audioStorage,
    },
    plan: 'pilot',
    createdAt: input.now,
    createdBy: input.uid,
  });

  const member = MemberDocSchema.parse({
    role: 'owner',
    ...(input.displayName !== undefined && { displayName: input.displayName }),
    joinedAt: input.now,
  });

  const summary = SummarySchema.parse(
    buildSummary({ animals: [], tasks, today: input.today, version: 1, updatedAt: input.now }),
  );

  return { tenant, member, summary, tasks, equipment };
}
