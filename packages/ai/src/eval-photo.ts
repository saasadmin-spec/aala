/**
 * `pnpm eval:photo` — tests/fixtures/photos/gercek/ altındaki gerçek fotoğrafları modele okutur.
 * Fotoğraflar kişisel veri içerebilir: klasör git'e girmez. Canlı model çağırır (ücretli).
 * Kullanım: pnpm eval:photo -- [--runs 1] [--model …] [--location …] [--project …]
 * `photos.local.json`: [{ "file": "kupe1.jpg", "kind": "ear_tag", "expected": { "earTag": "TR…" } }]
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HERD_PILOT_TODAY } from '@suru/fixtures';
import { PHOTO_TOOLS, type PhotoKind } from './photo/tools';
import { scorePhoto } from './photo/score';
import { VertexProvider } from './vertex';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '../../../tests/fixtures/photos/gercek');
const flag = (n: string): string | undefined => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

interface Photo {
  file: string;
  kind: PhotoKind;
  expected: Record<string, string | number>;
}

const manifest = join(dir, 'photos.local.json');
if (!existsSync(manifest)) {
  console.error(`${manifest} yok. Biçim için tests/fixtures/photos/README.md.`);
  process.exit(2);
}
const photos = (JSON.parse(readFileSync(manifest, 'utf8')) as Photo[]).filter((p) =>
  existsSync(join(dir, p.file)),
);
if (photos.length === 0) {
  console.error('Hiç fotoğraf bulunamadı.');
  process.exit(2);
}

const provider = new VertexProvider({
  project: flag('project') ?? process.env.AI_PROJECT ?? 'aala-1a8bb',
  location: flag('location') ?? process.env.AI_LOCATION ?? 'europe-west3',
  model: flag('model') ?? process.env.AI_MODEL ?? 'gemini-3.5-flash',
  systemPrompt: '',
  photoPrompt: readFileSync(join(here, '../prompts/photo.tr.md'), 'utf8'),
  getToken: async () =>
    execFileSync('gcloud', ['auth', 'print-access-token'], { encoding: 'utf8' }).trim(),
});

let toolOk = 0;
let fieldsOk = 0;
let fieldsAll = 0;
let total = 0;
for (let run = 0; run < Number(flag('runs') ?? 1); run++)
  for (const photo of photos) {
    const mimeType = extname(photo.file).toLowerCase() === '.webp' ? 'image/webp' : 'image/jpeg';
    const result = await provider.readPhoto({
      image: { mimeType, dataBase64: readFileSync(join(dir, photo.file)).toString('base64') },
      context: { today: HERD_PILOT_TODAY, animals: [] },
    });
    const score = scorePhoto(result.toolCalls[0], PHOTO_TOOLS[photo.kind], photo.expected);
    total++;
    toolOk += score.tool ? 1 : 0;
    fieldsOk += score.matched;
    fieldsAll += score.fields;
    console.log(
      `${score.tool && score.matched === score.fields ? 'OK  ' : 'HATA'} ${photo.file} ` +
        `araç=${result.toolCalls[0]?.tool ?? '-'} alan=${score.matched}/${score.fields} ${result.latencyMs} ms ` +
        `token=${result.usage?.inputTokens}/${result.usage?.outputTokens}`,
    );
  }
console.log(`\nAraç: ${toolOk}/${total} · Alan: ${fieldsOk}/${fieldsAll}`);
