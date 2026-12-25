import { addDays, toEpochDay, type ISODate } from '@suru/domain';

const WEEKDAYS = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
] as const;

/** 1970-01-01 Perşembe (indeks 4). */
export function weekdayTr(date: ISODate): string {
  return WEEKDAYS[(((toEpochDay(date) + 4) % 7) + 7) % 7] ?? 'Pazar';
}

/** Değerlendirme setindeki `{today}`, `{today-3}`, `{today+2}` yer tutucularını çözer. */
export function resolvePlaceholders<T>(value: T, today: ISODate): T {
  if (typeof value === 'string') {
    return value.replace(
      /\{today(?:([+-])(\d+))?\}/g,
      (_m, sign: string | undefined, n: string | undefined) =>
        sign === undefined || n === undefined
          ? today
          : addDays(today, sign === '-' ? -Number(n) : Number(n)),
    ) as T;
  }
  if (Array.isArray(value)) return value.map((v) => resolvePlaceholders(v, today)) as T;
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [
        k,
        resolvePlaceholders(v, today),
      ]),
    ) as T;
  }
  return value;
}

export interface InterpretContext {
  today: ISODate;
  /** Modele gidecek hayvan listesi; yalnızca kısa alanlar (docs/04: shortTag + ad + takma adlar + grup). */
  animals: readonly {
    shortTag: string;
    name?: string | undefined;
    aliases: readonly string[];
    group?: string | undefined;
  }[];
  notes?: readonly string[] | undefined;
}

/** Modele giden bağlam bloğu (her istekte). Tarih/gün adı burada çözülür; model tarih hesabını bundan yapar. */
export function renderContext(ctx: InterpretContext): string {
  const lines = ctx.animals.map((a) => {
    const names = [...new Set([a.name, ...a.aliases].filter((x): x is string => !!x))].join(', ');
    return `- ${a.shortTag} | ${names || '(adsız)'}${a.group ? ` | ${a.group}` : ''}`;
  });
  return [
    `Bugün: ${ctx.today} (${weekdayTr(ctx.today)}), Europe/Istanbul.`,
    'Hayvanlar (son 4 hane küpe | ad ve takma adlar | grup):',
    ...lines,
    ...(ctx.notes ?? []),
  ].join('\n');
}
