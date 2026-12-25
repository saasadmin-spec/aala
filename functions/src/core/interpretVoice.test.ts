import { describe, expect, it, vi } from 'vitest';
import { interpretVoiceCore, type InterpretDeps } from './interpretVoice';

const request = {
  tenantId: 't1',
  recordedOn: '2026-10-14',
  audio: { mimeType: 'audio/webm', dataBase64: 'AAAA' },
  animals: [{ shortTag: '0101', name: 'Sarıkız', aliases: [] }],
};
const caller = (role: string) => ({ uid: 'u1', tenants: { t1: role } });

function deps(allowed = true) {
  const interpret = vi.fn().mockResolvedValue({ toolCalls: [], latencyMs: 1 });
  const reserve = vi.fn().mockResolvedValue(allowed);
  const value: InterpretDeps = {
    provider: { interpret },
    usage: { reserve },
    dailyLimit: 5,
    now: () => new Date('2026-10-15T09:00:00Z'),
  };
  return { value, interpret, reserve };
}

describe('interpretVoiceCore', () => {
  it('kayıt günü modele "bugün" olarak gider, sayaç bugüne yazılır', async () => {
    const d = deps();
    await interpretVoiceCore(d.value, caller('worker'), request);
    expect(d.interpret.mock.calls[0]![0].context.today).toBe('2026-10-14');
    expect(d.reserve).toHaveBeenCalledWith('t1', '2026-10-15', 5, 'voiceCalls');
  });
  it('yetkisiz, bozuk ya da sınırı aşan istek modele gitmez', async () => {
    const d = deps(false);
    const run = (c: Parameters<typeof interpretVoiceCore>[1], body: object = request) =>
      interpretVoiceCore(d.value, c, body);
    await expect(run(undefined)).rejects.toMatchObject({ code: 'unauthenticated' });
    await expect(run(caller('advisor'))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(run({ uid: 'u', tenants: {} })).rejects.toMatchObject({
      code: 'permission-denied',
    });
    await expect(
      run(caller('owner'), { ...request, recordedOn: '2026-10-16' }),
    ).rejects.toMatchObject({ code: 'invalid-argument' });
    await expect(run(caller('owner'), { ...request, audio: {} })).rejects.toMatchObject({
      code: 'invalid-argument',
    });
    await expect(run(caller('owner'))).rejects.toMatchObject({ code: 'resource-exhausted' });
    expect(d.interpret).not.toHaveBeenCalled();
  });
});
