/**
 * `pnpm eval:voice` — tests/fixtures/utterances/*.json setini modele çalıştırır, araç / hayvan / tarih / sayı
 * doğruluğunu ayrı raporlar (docs/04). Canlı model çağırır (ücretli); birim test değildir.
 *
 * Kullanım: pnpm eval:voice -- [--runs 3] [--model gemini-3.5-flash] [--location europe-west3]
 *           [--project aala-1a8bb] [--limit 10] [--audio] [--only metin] [--strict] [--out sonuc.json]
 *           --audio: ifadeleri sentetik sesle (macOS `say`, Türkçe ses) modele ses olarak verir.
 * Ortam: AI_MODEL, AI_LOCATION, AI_PROJECT (bayraklar önceliklidir). Kimlik: `gcloud auth print-access-token`.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAliasIndex } from '@suru/domain';
import { HERD_PILOT_TODAY, herdPilotAnimals } from '@suru/fixtures';
import { resolvePlaceholders } from './context';
import { scoreCase, transcriptOf, wordErrorRate, type CaseScore, type ExpectedCall } from './score';
import { synthesize } from './speak';
import { VertexProvider } from './vertex';

const here = dirname(fileURLToPath(import.meta.url));
const flag = (n: string): string | undefined => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const project = flag('project') ?? process.env.AI_PROJECT ?? 'aala-1a8bb';
const location = flag('location') ?? process.env.AI_LOCATION ?? 'europe-west3';
const model = flag('model') ?? process.env.AI_MODEL ?? 'gemini-3.5-flash';
const only = flag('only');
const runs = Number(flag('runs') ?? 1);
const limit = Number(flag('limit') ?? Infinity);
const audioMode = process.argv.includes('--audio');
const audioDir = join(here, '../../../tests/fixtures/utterances/audio');
const THRESHOLD = 0.95; // faz-06 ilk hedef; gerçek setle yeniden belirlenir

interface Utterance {
  text: string;
  context: string;
  expected: ExpectedCall[];
  notes?: string;
}

const dir = join(here, '../../../tests/fixtures/utterances');
const all: Utterance[] = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Utterance[])
  .filter((u) => u.context.startsWith('herd-pilot'))
  .filter((u) => (only === undefined ? true : u.text.includes(only)))
  .slice(0, limit);

const today = HERD_PILOT_TODAY;
const idx = buildAliasIndex(herdPilotAnimals.map((a) => ({ ...a, active: true })));
const animals = herdPilotAnimals.map((a) => ({
  shortTag: a.shortTag,
  ...(a.name !== undefined && { name: a.name }),
  aliases: a.aliases,
}));

const token = (): Promise<string> =>
  Promise.resolve(
    execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8' }).trim(),
  );
const provider = new VertexProvider({
  project,
  location,
  model,
  systemPrompt: readFileSync(join(here, '../prompts/interpret.tr.md'), 'utf8'),
  getToken: token,
});

const dims = ['tool', 'animals', 'date', 'numbers'] as const;
const tally = Object.fromEntries(dims.map((d) => [d, { ok: 0, n: 0 }])) as Record<
  (typeof dims)[number],
  { ok: number; n: number }
>;
let inTok = 0;
let outTok = 0;
const failures: string[] = [];
const latencies: number[] = [];
const wers: number[] = [];

console.log(
  `eval:voice — model=${model} bölge=${location} proje=${project} ifade=${all.length} tur=${runs} girdi=${audioMode ? 'ses (sentetik)' : 'metin'}`,
);

for (const u of all) {
  const expected = resolvePlaceholders(u.expected, today);
  for (let r = 0; r < runs; r++) {
    let score: CaseScore;
    let got = '';
    let heard: string | undefined;
    try {
      const res = await provider.interpret({
        ...(audioMode ? { audio: synthesize(u.text, audioDir) } : { text: u.text }),
        context: { today, animals },
      });
      heard = transcriptOf(res.toolCalls);
      if (audioMode) wers.push(heard === undefined ? 1 : wordErrorRate(u.text, heard));
      inTok += res.usage?.inputTokens ?? 0;
      outTok += res.usage?.outputTokens ?? 0;
      latencies.push(res.latencyMs);
      score = scoreCase(expected, res.toolCalls, idx);
      got = JSON.stringify(
        res.toolCalls.map((c) => ({ tool: c.tool, ...c.args, transcript: undefined })),
      );
    } catch (e) {
      score = { tool: false, animals: null, date: null, numbers: null };
      got = `HATA: ${(e as Error).message}`;
    }
    for (const d of dims) {
      const v = score[d];
      if (v === null) continue;
      tally[d].n++;
      if (v) tally[d].ok++;
    }
    const bad = dims.filter((d) => score[d] === false);
    if (bad.length > 0)
      failures.push(
        `✗ [${bad.join(',')}] "${u.text}" (tur ${r + 1})${audioMode ? `\n    duyulan:  ${heard ?? '(transcript yok)'}` : ''}\n    beklenen: ${JSON.stringify(expected)}\n    gelen:    ${got}`,
      );
  }
}

console.log('\nBoyut        doğruluk');
let belowTarget = false;
for (const d of dims) {
  const { ok, n } = tally[d];
  const pct = n === 0 ? NaN : ok / n;
  if (n > 0 && pct < THRESHOLD) belowTarget = true;
  console.log(
    `${d.padEnd(10)} ${n === 0 ? '—' : `%${(pct * 100).toFixed(1)}`.padEnd(7)} (${ok}/${n})${n > 0 && pct < THRESHOLD ? '  ← hedef %95 altı' : ''}`,
  );
}
latencies.sort((a, b) => a - b);
const p50 = latencies[Math.floor(latencies.length / 2)] ?? 0;
if (audioMode && wers.length > 0) {
  const mean = wers.reduce((a, b) => a + b, 0) / wers.length;
  const exact = wers.filter((w) => w === 0).length;
  console.log(
    `\nTranskript sözcük hata oranı (bilgi amaçlı; rakam/yazı farkı sayılır): ort. %${(mean * 100).toFixed(1)}, birebir ${exact}/${wers.length}`,
  );
}
console.log(
  `\nToken: girdi ${inTok}, çıktı ${outTok}. Gecikme p50 ${p50} ms, en yavaş ${latencies.at(-1) ?? 0} ms.`,
);
if (failures.length > 0) console.log(`\nHatalar (${failures.length}):\n${failures.join('\n')}`);

const out = flag('out');
if (out)
  writeFileSync(
    out,
    JSON.stringify(
      { model, location, runs, audioMode, tally, wers, inTok, outTok, failures },
      null,
      2,
    ),
  );
if (process.argv.includes('--strict') && belowTarget) process.exit(1);
