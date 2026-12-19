/**
 * Eval için sentetik Türkçe ses üretir (yalnızca macOS: `say` + `afconvert`). Gerçek konuşmanın yerini
 * TUTMAZ: temiz, şivesiz, gürültüsüz bir alt sınır ölçümüdür. Çıktılar git'e girmez (yeniden üretilir).
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const SPEAK_VOICE = 'Yelda';
export const AUDIO_MIME = 'audio/mp4';

export function synthesize(
  text: string,
  dir: string,
): { mimeType: string; dataBase64: string; file: string } {
  mkdirSync(dir, { recursive: true });
  const key = createHash('sha1').update(`${SPEAK_VOICE}|${text}`).digest('hex').slice(0, 12);
  const file = join(dir, `${key}.m4a`);
  if (!existsSync(file)) {
    const aiff = join(tmpdir(), `suru-speak-${key}.aiff`);
    try {
      execFileSync('say', ['-v', SPEAK_VOICE, '-o', aiff, text]);
      execFileSync('afconvert', [aiff, file, '-f', 'm4af', '-d', 'aac']);
    } finally {
      rmSync(aiff, { force: true });
    }
  }
  return { mimeType: AUDIO_MIME, dataBase64: readFileSync(file).toString('base64'), file };
}
