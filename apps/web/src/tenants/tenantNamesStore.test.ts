import { describe, expect, it, vi } from 'vitest';
import { createTenantNamesStore } from './tenantNamesStore';

describe('tenantNamesStore', () => {
  it('adları okur; aynı işletme ikinci kez okunmaz', async () => {
    const loadName = vi.fn(async (id: string) => (id === 'a' ? 'Ahır A' : null));
    const store = createTenantNamesStore({ loadName });
    await store.getState().load(['a', 'b']);
    await store.getState().load(['a', 'b']);
    expect(loadName).toHaveBeenCalledTimes(2);
    expect(store.getState().names).toEqual({ a: 'Ahır A' });
  });

  it('eşzamanlı çağrılar tek okuma yapar', async () => {
    const loadName = vi.fn(async () => 'X');
    const store = createTenantNamesStore({ loadName });
    await Promise.all([store.getState().load(['a']), store.getState().load(['a'])]);
    expect(loadName).toHaveBeenCalledTimes(1);
  });

  it('hata sessizdir ve yeniden denenebilir', async () => {
    let fail = true;
    const loadName = vi.fn(async () => {
      if (fail) throw new Error('ağ');
      return 'Ad';
    });
    const store = createTenantNamesStore({ loadName });
    await store.getState().load(['a']);
    expect(store.getState().names).toEqual({});
    fail = false;
    await store.getState().load(['a']);
    expect(store.getState().names).toEqual({ a: 'Ad' });
  });
});
