import { describe, expect, it } from 'vitest';
import { EVENT_TYPES } from '@suru/domain';
import { tr } from './tr';

describe('olay adları', () => {
  it('her hayvancılık olayının onay kartında Türkçe adı var', () => {
    const missing = EVENT_TYPES.livestock.filter((type) => !(`event.${type}` in tr));
    expect(missing).toEqual([]);
  });
});
