import { describe, expect, it, vi } from 'vitest';

vi.mock('../firebase/client', () => ({ app: {} }));
const { pushSupport } = await import('./push');

const env = {
  ios: false,
  standalone: false,
  hasPush: true,
  permission: 'default' as const,
  configured: true,
};

describe('pushSupport', () => {
  it('durumları ayırır', () => {
    expect(pushSupport(env)).toBe('ready');
    expect(pushSupport({ ...env, ios: true, hasPush: false })).toBe('install');
    expect(pushSupport({ ...env, ios: true, standalone: true })).toBe('ready');
    expect(pushSupport({ ...env, hasPush: false })).toBe('unsupported');
    expect(pushSupport({ ...env, permission: 'denied' })).toBe('denied');
    expect(pushSupport({ ...env, configured: false })).toBe('unconfigured');
  });
});
