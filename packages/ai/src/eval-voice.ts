/**
 * `pnpm eval:voice` — tests/fixtures/utterances/*.json setini modele çalıştırır, araç / hayvan / tarih / sayı
 * doğruluğunu ayrı raporlar (docs/04). Canlı model çağırır (ücretli); birim test değildir.
 *
 * Kullanım: pnpm eval:voice -- [--runs 3] [--model gemini-3.5-flash] [--location europe-west3]
 *           [--project aala-1a8bb] [--limit 10] [--audio | --real] [--only metin] [--strict] [--out sonuc.json]
 *           --real: tests/fixtures/utterances/gercek/gercek.local.json + o klasördeki gerçek kayıtlar (git'e girmez).
 *           --audio: ifadeleri sentetik sesle (macOS `say`, Türkçe ses) modele ses olarak verir.
 * Ortam: AI_MODEL, AI_LOCATION, AI_PROJECT (bayraklar önceliklidir). Kimlik: `gcloud auth print-access-token`.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAliasIndex } from '@suru/domain';
import { HERD_PILOT_TODAY, herdPilotAnimals } from '@suru/fixtures';
import { resolvePlaceholders } from './context';
import { MILKING_NOTES } from './milking';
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
const realMode = process.argv.includes('--real');
const audioMode = realMode || process.argv.includes('--audio');
const audioDir = join(here, '../../../tests/fixtures/utterances/audio');
const THRESHOLD = 0.95; // faz-06 ilk hedef; gerçek setle yeniden belirlenir

interface Utterance {
  /** Yalnızca --real: `gercek/` klasöründeki kayıt dosyası. */
  file?: string;
  text: string;
  context: string;
  expected: ExpectedCall[];
  notes?: string;
}

const dir = join(here, '../../../tests/fixtures/utterances');
const realDir = join(dir, 'gercek');
const MIME_BY_EXT: Record<string, string> = {
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
};

function loadUtterances(): Utterance[] {
  if (realMode) {
    const manifest = join(realDir, 'gercek.local.json');
    if (!existsSync(manifest)) {
      console.error(
        `--real: ${manifest} yok. Biçim için tests/fixtures/utterances/README.md "Gerçek kayıtlar" bölümüne bakın.`,
      );
      process.exit(2);
    }
    const items = JSON.parse(readFileSync(manifest, 'utf8')) as Utterance[];
    const present = items.filter((u) => u.file && existsSync(join(realDir, u.file)));
    const missing = items.length - present.length;
    if (missing > 0)
      console.warn(`--real: ${missing}/${items.length} kayıt dosyası henüz yok, atlanıyor.`);
    if (present.length === 0) {
      console.error('--real: hiç kayıt dosyası bulunamadı.');
      process.exit(2);
    }
    return present.map((u) => ({ ...u, context: u.context ?? 'herd-pilot' }));
  }
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as Utterance[])
    .filter((u) => u.context.startsWith('herd-pilot'));
}

const all: Utterance[] = loadUtterances()
  .filter((u) => (only === undefined ? true : u.text.includes(only)))
  .slice(0, limit);

function audioFor(u: Utterance): { mimeType: string; dataBase64: string } {
  if (realMode && u.file) {
    const ext = (u.file.split('.').pop() ?? '').toLowerCase();
    const mimeType = MIME_BY_EXT[ext];
    if (!mimeType) throw new Error(`--real: bilinmeyen uzantı: ${u.file}`);
    return { mimeType, dataBase64: readFileSync(join(realDir, u.file)).toString('base64') };
  }
  return synthesize(u.text, audioDir);
}

const today = HERD_PILOT_TODAY;
const idx = buildAliasIndex(herdPilotAnimals.map((a) => ({ ...a, active: true })));
const animals = herdPilotAnimals.map((a) => ({
  shortTag: a.shortTag!,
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
  followUpPrompt: readFileSync(join(here, '../prompts/interpret-followup.tr.md'), 'utf8'),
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
  `eval:voice — model=${model} bölge=${location} proje=${project} ifade=${all.length} tur=${runs} girdi=${realMode ? 'ses (gerçek kayıt)' : audioMode ? 'ses (sentetik)' : 'metin'}`,
);

for (const u of all) {
  const expected = resolvePlaceholders(u.expected, today);
  for (let r = 0; r < runs; r++) {
    let score: CaseScore;
    let got = '';
    let heard: string | undefined;
    try {
      const res = await provider.interpret({
        ...(audioMode ? { audio: audioFor(u) } : { text: u.text }),
        // Sağım modu ifadeleri uygulamadaki gibi ekran notuyla gönderilir.
        context: {
          today,
          animals,
          ...(u.context.includes('sağım modu') && { notes: [...MILKING_NOTES] }),
        },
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
        `✗ [${bad.join(',')}] "${u.text}"${u.file ? ` (${u.file})` : ''} (tur ${r + 1})${audioMode ? `\n    duyulan:  ${heard ?? '(transcript yok)'}` : ''}\n    beklenen: ${JSON.stringify(expected)}\n    gelen:    ${got}`,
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
      { model, location, runs, audioMode, realMode, tally, wers, inTok, outTok, failures },
      null,
      2,
    ),
  );
if (process.argv.includes('--strict') && belowTarget) process.exit(1);
