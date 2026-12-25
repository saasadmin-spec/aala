import { describe, expect, it } from 'vitest';
import { TASK_TITLE_KEYS } from '@suru/domain';
import { tr } from './tr';

describe('görev başlıkları', () => {
  it('her kural anahtarının Türkçe metni var', () => {
    expect(TASK_TITLE_KEYS.filter((k) => !(k in tr))).toEqual([]);
  });
});
