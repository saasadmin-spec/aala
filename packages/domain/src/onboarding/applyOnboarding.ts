import type { ISODate } from '../date';
import { addDays } from '../date';
import type { EquipmentType } from '../schemas/business';
import type { Features, Modules, OnboardingAnswers, TenantConfig } from '../schemas/onboarding';
import type { Settings } from '../schemas/settings';
import type { TaskDraft } from '../schemas/task';

/** i18n anahtarı + parametreleri; metin `apps/web/src/i18n/tr.ts` içindedir. */
export interface MessageLine {
  key: string;
  params: Record<string, string | number>;
}

export interface EquipmentDraft {
  type: Exclude<EquipmentType, 'other'>;
  /** i18n anahtarı: `equipment.<type>` */
  nameKey: string;
  /** Kayıt sırasında kullanılan varsayılan ad (kullanıcı sonradan değiştirir). */
  name: string;
  /** Sesle eşleştirme için Türkçe takma adlar. */
  aliases: string[];
  /** TODO(uzman): bakım aralıkları üretici kılavuzuyla doğrulanmadan şablon planı üretilmez. */
  maintenancePlans: [];
}

export interface OnboardingResult {
  modules: Modules;
  features: Features;
  settingsPatch: Partial<Settings>;
  equipmentDrafts: EquipmentDraft[];
  setupCards: TaskDraft[];
  summaryLines: MessageLine[];
  /** Mevcut yapılandırmaya göre değişenler (ayarlar ekranında kullanıcıya bildirilir). Veri silinmez. */
  changes: MessageLine[];
  /** Sabah sağımına göre koyu tema önerisi; uygulaması arayüz katmanındadır. */
  darkThemeSuggestion?: { until: string };
}

const DEFAULT_MILKING_TIMES: Record<2 | 3, string[]> = {
  2: ['05:30', '17:30'],
  // Kullanıcı değiştirebilir varsayılan; alan bilgisi değil, yalnızca başlangıç değeri.
  3: ['05:00', '13:00', '21:00'],
};
const NOTIFICATION_DELAY_MIN = 30; // docs/10: sağımdan 30 dk sonra
const DARK_THEME_DELAY_MIN = 60; // TODO(uzman): saha geri bildirimiyle ayarlanacak
const DEFAULT_TEST_DAY = 'twice_monthly' as const;

const EQUIPMENT_NAMES: Record<Exclude<EquipmentType, 'other'>, string> = {
  milking_unit: 'Sağım ünitesi',
  milk_tank: 'Süt tankı',
  mixer_wagon: 'Yem karma makinesi',
  tractor: 'Traktör',
  generator: 'Jeneratör',
};

const EQUIPMENT_ALIASES: Record<Exclude<EquipmentType, 'other'>, string[]> = {
  milking_unit: ['sağım ünitesi', 'sağım makinesi'],
  milk_tank: ['süt tankı', 'soğutma tankı'],
  mixer_wagon: ['yem karma makinesi', 'mikser', 'karma makinesi'],
  tractor: ['traktör'],
  generator: ['jeneratör'],
};

/** Kurulum kartları: tercih edilen gün (onboarding gününden sonra) ve sıra. */
const SETUP_CARDS = [
  { id: 'setup.feed', rule: 'R-SETUP-01', day: 1 },
  { id: 'setup.breed', rule: 'R-SETUP-02', day: 2 },
  { id: 'setup.parcels', rule: 'R-SETUP-03', day: 2 },
  { id: 'setup.enableCrop', rule: 'R-SETUP-04', day: 2 },
  { id: 'setup.insemination', rule: 'R-SETUP-05', day: 3 },
  { id: 'setup.vet', rule: 'R-SETUP-06', day: 4 },
  { id: 'setup.equipment', rule: 'R-SETUP-07', day: 5 },
  { id: 'setup.team', rule: 'R-SETUP-08', day: 6 },
  { id: 'setup.milkSales', rule: 'R-SETUP-09', day: 7 },
  { id: 'setup.history', rule: 'R-SETUP-10', day: 8 },
] as const;
type CardId = (typeof SETUP_CARDS)[number]['id'];

function addMinutes(time: string, minutes: number): string {
  const [h = '0', m = '0'] = time.split(':');
  const total = (((Number(h) * 60 + Number(m) + minutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function deriveModules(a: OnboardingAnswers): Modules {
  // Güvenli varsayılan: cevap yoksa hayvancılık açık, tarım kapalı.
  const activity = a.activity ?? 'livestock';
  return { livestock: activity !== 'crop', crop: activity !== 'livestock' };
}

/**
 * Cevaplardan yapılandırmayı üretir. Saf ve deterministiktir: aynı girdi → aynı çıktı.
 * Veri silmez; yalnızca özellikleri açar/kapatır (kapanan özelliğin eski kayıtları arşivde kalır).
 * Modül dışı sorulara verilmiş eski cevaplar yok sayılır (silinmez).
 */
export function applyOnboarding(
  answers: OnboardingAnswers,
  today: ISODate,
  current?: TenantConfig,
): OnboardingResult {
  const modules = deriveModules(answers);
  const livestock = modules.livestock;
  const production = livestock ? (answers.production ?? 'dairy') : undefined;
  const dairy = production === 'dairy' || production === 'both';
  const beef = production === 'beef' || production === 'both';
  const measured =
    answers.milkMeasurement === 'mechanical_meter' ||
    answers.milkMeasurement === 'electronic_meter';

  const features: Features = {
    milking: dairy,
    milkingMode: dairy && measured,
    fattening: beef,
    feedCostFromInvoices: livestock && answers.feedSupply === 'bought_tmr',
  };

  // ── Ayarlar
  const settingsPatch: Partial<Settings> = {};
  let darkThemeSuggestion: OnboardingResult['darkThemeSuggestion'];
  if (dairy) {
    const perDay = answers.milkingsPerDay ?? (answers.milkingTimes?.length === 3 ? 3 : 2);
    const times = answers.milkingTimes ?? DEFAULT_MILKING_TIMES[perDay];
    settingsPatch.milkingsPerDay = perDay;
    settingsPatch.milkingTimes = [...times];
    const first = [...times].sort()[0];
    if (first !== undefined) {
      settingsPatch.notificationTime = addMinutes(first, NOTIFICATION_DELAY_MIN);
      darkThemeSuggestion = { until: addMinutes(first, DARK_THEME_DELAY_MIN) };
    }
    if (features.milkingMode) {
      settingsPatch.testDayFrequency = answers.testDayFrequency ?? DEFAULT_TEST_DAY;
    }
  }
  // TODO(uzman): ırka göre matureWeightKg / gestationDays önerisi, ırk tablosu veterinerle doğrulanınca.

  // ── Ekipman
  const equipmentDrafts: EquipmentDraft[] = [];
  for (const type of new Set(answers.equipment ?? [])) {
    if (type === 'other') continue;
    equipmentDrafts.push({
      type,
      nameKey: `equipment.${type}`,
      name: EQUIPMENT_NAMES[type],
      aliases: [...EQUIPMENT_ALIASES[type]],
      maintenancePlans: [],
    });
  }

  // ── Kurulum kartları
  const done = new Set(current?.onboarding?.completedSteps ?? []);
  const needed = (id: CardId): boolean => {
    if (done.has(id)) return false;
    switch (id) {
      case 'setup.feed':
        return livestock && answers.feedSupply === undefined;
      case 'setup.breed':
        return livestock && answers.breed === undefined;
      case 'setup.insemination':
        return livestock && answers.inseminationBy === undefined;
      case 'setup.team':
        return true;
      case 'setup.vet':
      case 'setup.history':
        return livestock;
      case 'setup.equipment':
        return answers.equipment === undefined;
      case 'setup.milkSales':
        return dairy && answers.milkBuyer === undefined;
      case 'setup.parcels':
        return modules.crop;
      case 'setup.enableCrop':
        return livestock && !modules.crop && answers.feedSupply === 'own_production';
    }
  };
  const setupCards: TaskDraft[] = [];
  let lastDay = 0;
  for (const card of SETUP_CARDS) {
    if (!needed(card.id)) continue;
    const day = Math.max(card.day, lastDay + 1); // günde en fazla 1 kart
    lastDay = day;
    setupCards.push({
      ruleId: card.rule,
      dedupeKey: `${card.rule}:tenant:${card.id}`,
      kind: 'info',
      dueDate: addDays(today, day),
      titleKey: `${card.id}.title`,
      params: {},
    });
  }

  // ── Özet
  const summaryLines: MessageLine[] = [];
  if (livestock && modules.crop) summaryLines.push({ key: 'summary.modules.both', params: {} });
  else if (modules.crop) summaryLines.push({ key: 'summary.modules.crop', params: {} });
  else summaryLines.push({ key: `summary.production.${production ?? 'dairy'}`, params: {} });
  if (features.milkingMode) {
    summaryLines.push({
      key: 'summary.milkingMode.on',
      params: { frequency: settingsPatch.testDayFrequency ?? DEFAULT_TEST_DAY },
    });
  } else if (features.milking) {
    summaryLines.push({ key: 'summary.milkingMode.off', params: {} });
  }
  if (settingsPatch.notificationTime !== undefined) {
    summaryLines.push({
      key: 'summary.notification',
      params: { time: settingsPatch.notificationTime },
    });
  }
  if (setupCards.length > 0) {
    summaryLines.push({ key: 'summary.setupCards', params: { count: setupCards.length } });
  }

  // ── Değişiklikler (yeniden çalıştırma)
  const changes: MessageLine[] = [];
  if (current) {
    for (const mod of ['livestock', 'crop'] as const) {
      if (current.modules[mod] !== modules[mod]) {
        changes.push({
          key: `change.module.${mod}.${modules[mod] ? 'on' : 'off'}`,
          params: {},
        });
      }
    }
    for (const f of ['milking', 'milkingMode', 'fattening', 'feedCostFromInvoices'] as const) {
      if (current.features[f] !== features[f]) {
        changes.push({ key: `change.feature.${f}.${features[f] ? 'on' : 'off'}`, params: {} });
      }
    }
  }

  return {
    modules,
    features,
    settingsPatch,
    equipmentDrafts,
    setupCards,
    summaryLines: summaryLines.slice(0, 4),
    changes,
    ...(darkThemeSuggestion && { darkThemeSuggestion }),
  };
}
