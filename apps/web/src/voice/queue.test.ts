import { describe, expect, it } from 'vitest';
import { isStale, nextToProcess, STALE_AFTER_MS } from './queue';

const now = 10 * STALE_AFTER_MS;
const item = (id: string, age: number) => ({ id, createdAt: now - age });

describe('ses kuyruğu', () => {
  it('7 günden eskisi bayat', () => {
    expect(isStale(item('a', STALE_AFTER_MS), now)).toBe(false);
    expect(isStale(item('a', STALE_AFTER_MS + 1), now)).toBe(true);
  });
  it('en eski taze ve hatasız kayıt seçilir', () => {
    const items = [item('new', 1), item('old', 500), item('stale', STALE_AFTER_MS + 1)];
    expect(nextToProcess(items, new Set(), now)?.id).toBe('old');
    expect(nextToProcess(items, new Set(['old']), now)?.id).toBe('new');
    expect(nextToProcess(items, new Set(['old', 'new']), now)).toBeUndefined();
  });
});
