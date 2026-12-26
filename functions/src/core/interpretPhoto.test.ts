import { describe, expect, it, vi } from 'vitest';
import { interpretPhotoCore, type PhotoDeps } from './interpretPhoto';

const request = {
  tenantId: 't1',
  recordedOn: '2026-10-15',
  image: { mimeType: 'image/jpeg', dataBase64: 'AAAA' },
  kind: 'ear_tag',
  animals: [],
};
const caller = (role: string) => ({ uid: 'u1', tenants: { t1: role } });

function deps(allowed = true) {
  const readPhoto = vi.fn().mockResolvedValue({ toolCalls: [], latencyMs: 1 });
  const reserve = vi.fn().mockResolvedValue(allowed);
  const value: PhotoDeps = {
    provider: { readPhoto },
    usage: { reserve },
    dailyLimit: 7,
    now: () => new Date('2026-10-15T09:00:00Z'),
  };
  return { value, readPhoto, reserve };
}

describe('interpretPhotoCore', () => {
  it('seçilen türü modele iletir, fotoğraf sayacını artırır', async () => {
    const d = deps();
    await interpretPhotoCore(d.value, caller('worker'), request);
    expect(d.readPhoto.mock.calls[0]![0]).toMatchObject({ kind: 'ear_tag' });
    expect(d.reserve).toHaveBeenCalledWith('t1', '2026-10-15', 7, 'photoCalls');
  });
  it('yetkisiz, bozuk ya da sınırı aşan istek modele gitmez', async () => {
    const d = deps(false);
    const run = (c: Parameters<typeof interpretPhotoCore>[1], body: object = request) =>
      interpretPhotoCore(d.value, c, body);
    await expect(run(undefined)).rejects.toMatchObject({ code: 'unauthenticated' });
    await expect(run(caller('advisor'))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(run(caller('owner'), { ...request, image: {} })).rejects.toMatchObject({
      code: 'invalid-argument',
    });
    await expect(run(caller('owner'))).rejects.toMatchObject({ code: 'resource-exhausted' });
    expect(d.readPhoto).not.toHaveBeenCalled();
  });
});
