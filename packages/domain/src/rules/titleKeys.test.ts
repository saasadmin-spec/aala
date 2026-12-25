import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TASK_TITLE_KEYS } from './titleKeys';

describe('TASK_TITLE_KEYS', () => {
  it('kurallarda geçen her başlık anahtarı listede, listede fazlası yok', () => {
    const dir = new URL('.', import.meta.url);
    const used = readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'titleKeys.ts')
      .flatMap((f) => readFileSync(new URL(f, dir), 'utf8').match(/'task\.[a-z0-9.]+'/g) ?? [])
      .map((m) => m.slice(1, -1));
    expect([...new Set(used)].sort()).toEqual([...TASK_TITLE_KEYS].sort());
  });
});
