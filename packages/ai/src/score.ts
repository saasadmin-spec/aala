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
  for (const c of calls) for (const e of eventsOf(c)) walk(e.payload);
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

  const toolKey = (cs: Loose[]): string[] =>
    cs
      .flatMap((c) =>
        c.tool === 'record_events'
          ? eventsOf(c).map((e) => `record:${String(e.type)}`)
          : [String(c.tool)],
      )
      .sort();
  const tool = same(toolKey(exp), toolKey(act));

  const expRefs = refsOf(exp);
  const animals =
    expRefs.length === 0 ? null : same(resolveAll(expRefs, idx), resolveAll(refsOf(act), idx));

  const expEvents = exp.flatMap(eventsOf).filter((e) => typeof e.date === 'string');
  const actEvents = act.flatMap(eventsOf);
  const date =
    expEvents.length === 0
      ? null
      : expEvents.every((e) => actEvents.some((a) => a.type === e.type && a.date === e.date));

  const expNums = numbersOf(exp);
  const numbers = expNums.length === 0 ? null : same(expNums, numbersOf(act));

  return { tool, animals, date, numbers };
}
