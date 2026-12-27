import { resolveAnimalRef, type AliasIndex } from '@suru/domain';
import type { ToolCall } from './tools';

/** Değerlendirme setindeki beklenen çağrı: `{ tool, ...args }` (yalnızca karşılaştırılan alanlar yazılır). */
export interface ExpectedCall {
  tool: string;
  [key: string]: unknown;
}

/** Boyut sonuçları; `null` = bu ifade o boyutu ölçmüyor (beklenen yok). */
export interface CaseScore {
  tool: boolean;
  animals: boolean | null;
  date: boolean | null;
  numbers: boolean | null;
}

type Loose = Record<string, unknown>;

const flat = (c: ExpectedCall | ToolCall): Loose =>
  'args' in c && typeof c.args === 'object' && c.args !== null
    ? { tool: c.tool, ...(c.args as Loose) }
    : (c as Loose);

const eventsOf = (c: Loose): Loose[] => (Array.isArray(c.events) ? (c.events as Loose[]) : []);

function refsOf(calls: Loose[]): string[] {
  const out: string[] = [];
  for (const c of calls) {
    if (typeof c.animalRef === 'string') out.push(c.animalRef);
    const reportRef = (c.params as Loose | undefined)?.animalRef;
    if (typeof reportRef === 'string') out.push(reportRef);
    for (const e of eventsOf(c)) {
      for (const r of (e.animalRefs as string[] | undefined) ?? []) out.push(r);
      const ms = ((e.payload as Loose | undefined)?.measurements as Loose[] | undefined) ?? [];
      for (const m of ms) if (typeof m.animalRef === 'string') out.push(m.animalRef);
    }
  }
  return out;
}

function numbersOf(calls: Loose[]): number[] {
  const out: number[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === 'number') out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v !== null && typeof v === 'object') Object.values(v as Loose).forEach(walk);
  };
  for (const c of calls) {
    for (const e of eventsOf(c)) walk(e.payload);
    if (c.tool === 'record_transaction') walk([c.amount, c.liters, c.quantity]);
    if (c.tool === 'record_field_event') walk([c.quantity, c.cost, c.preHarvestDays]);
  }
  return out.sort((a, b) => a - b);
}

const same = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i]);

function resolveAll(refs: string[], idx: AliasIndex): string[] {
  const keys = refs.map((r) => {
    const res = resolveAnimalRef(r, idx);
    return res.kind === 'match'
      ? res.animalId
      : res.kind === 'ambiguous'
        ? `?${res.animalIds.join('|')}`
        : `none:${r}`;
  });
  return [...new Set(keys)].sort();
}

/** Beklenen çağrı listesini modelin döndürdüğüyle karşılaştırır (yer tutucular önceden çözülmüş olmalı). */
export function scoreCase(
  expected: ExpectedCall[],
  actual: ToolCall[],
  idx: AliasIndex,
): CaseScore {
  const exp = expected.map(flat);
  const act = actual.map(flat);

  // Rapor kimliği yalnızca beklenende yazılıysa karşılaştırılır.
  const byReport = exp.some((c) => c.tool === 'show_report' && typeof c.reportId === 'string');
  const toolKey = (cs: Loose[]): string[] =>
    cs
      .flatMap((c) =>
        c.tool === 'record_events'
          ? eventsOf(c).map((e) => `record:${String(e.type)}`)
          : c.tool === 'record_field_event'
            ? [`field:${String(c.action)}`]
            : c.tool === 'record_transaction'
              ? [`transaction:${String(c.direction)}:${String(c.category)}`]
              : byReport && c.tool === 'show_report'
                ? [`show_report:${String(c.reportId)}`]
                : [String(c.tool)],
      )
      .sort();
  const tool = same(toolKey(exp), toolKey(act));

  const expRefs = refsOf(exp);
  // Makine adı da hedef eşlemesidir: model ek almış söyleyiş verebilir, içerme aranır.
  const fold = (v: unknown) => String(v ?? '').toLocaleLowerCase('tr-TR');
  const expMachines = exp.flatMap(eventsOf).filter((e) => typeof e.equipmentRef === 'string');
  const machinesOk = expMachines.every((e) =>
    act.flatMap(eventsOf).some((a) => fold(a.equipmentRef).includes(fold(e.equipmentRef))),
  );
  const animals =
    expRefs.length === 0 && expMachines.length === 0
      ? null
      : machinesOk &&
        (expRefs.length === 0 || same(resolveAll(expRefs, idx), resolveAll(refsOf(act), idx)));

  const expEvents = exp.flatMap(eventsOf).filter((e) => typeof e.date === 'string');
  const actEvents = act.flatMap(eventsOf);
  // Rapor dönemi (sözlü aralık) da tarih boyutunda ölçülür.
  const rangesOf = (cs: Loose[]) =>
    cs.flatMap((c) => {
      const range = (c.params as Loose | undefined)?.range;
      return typeof range === 'string' ? [range] : [];
    });
  const expRanges = rangesOf(exp);
  const date =
    expEvents.length === 0 && expRanges.length === 0
      ? null
      : expEvents.every((e) => actEvents.some((a) => a.type === e.type && a.date === e.date)) &&
        expRanges.every((r) => rangesOf(act).includes(r));

  const expNums = numbersOf(exp);
  const numbers = expNums.length === 0 ? null : same(expNums, numbersOf(act));

  return { tool, animals, date, numbers };
}

/** Karşılaştırma için normalleştirme: Türkçe küçük harf, noktalama yok, boşlukla bölünmüş sözcükler. */
const words = (t: string): string[] =>
  t
    .toLocaleLowerCase('tr')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);

/**
 * Sözcük hata oranı (Levenshtein / referans sözcük sayısı). 0 = aynı. Sayılar rakam mı yazı mı
 * yazıldığına duyarlıdır ("12,5" ≠ "on iki buçuk"): bilgi amaçlıdır, geçti/kaldı ölçütü değildir.
 */
export function wordErrorRate(reference: string, hypothesis: string): number {
  const r = words(reference);
  const h = words(hypothesis);
  if (r.length === 0) return h.length === 0 ? 0 : 1;
  let prev = Array.from({ length: h.length + 1 }, (_, j) => j);
  for (let i = 1; i <= r.length; i++) {
    const cur = [i];
    for (let j = 1; j <= h.length; j++) {
      cur[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (cur[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + (r[i - 1] === h[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return (prev[h.length] ?? 0) / r.length;
}

/** Modelin duyduğu ifade: ilk aracın `transcript` alanı (K011: her araçta zorunlu). */
export function transcriptOf(calls: ToolCall[]): string | undefined {
  for (const c of calls) {
    const t = (c.args as Loose).transcript;
    if (typeof t === 'string' && t.length > 0) return t;
  }
  return undefined;
}
