import { describe, expect, it, vi } from 'vitest';
import { confirmApplied, type ServerRead } from './confirmApplied';

const fail = (code: string) => Object.assign(new Error(code), { code });
const wait = vi.fn(async () => {});
const reading = (data: Record<string, unknown> | undefined): ServerRead => vi.fn(async () => data);

describe('confirmApplied', () => {
  it('doküman varsa yazılmıştır, yoksa gerçek rettir', async () => {
    expect(await confirmApplied({ path: 'events/e' }, reading({}), wait)).toBe(true);
    expect(await confirmApplied({ path: 'events/e' }, reading(undefined), wait)).toBe(false);
  });

  it('iptalde alanlar bizimki olmalı (başkasının iptali hata kalır)', async () => {
    const marker = { path: 'events/e', fields: { voidedAt: 't', voidedBy: 'u1' } };
    expect(await confirmApplied(marker, reading({ voidedAt: 't', voidedBy: 'u1' }), wait)).toBe(
      true,
    );
    expect(await confirmApplied(marker, reading({ voidedAt: 't', voidedBy: 'u2' }), wait)).toBe(
      false,
    );
    expect(await confirmApplied(marker, reading({}), wait)).toBe(false);
  });

  it('bağlantı yoksa artan aralıkla yeniden dener', async () => {
    wait.mockClear();
    let left = 7;
    const read: ServerRead = async () => {
      if (left-- > 0) throw fail('unavailable');
      return {};
    };
    expect(await confirmApplied({ path: 'events/e' }, read, wait)).toBe(true);
    expect(wait.mock.calls.map((c: unknown[]) => c[0])).toEqual([
      1000, 2000, 4000, 8000, 16000, 30000, 30000,
    ]);
  });

  it('başka okuma hatası ilk reddi korur', async () => {
    const read: ServerRead = async () => {
      throw fail('permission-denied');
    };
    expect(await confirmApplied({ path: 'events/e' }, read, wait)).toBe(false);
  });
});
