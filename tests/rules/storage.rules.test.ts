import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';
import { ROLES, type Role } from '@suru/domain';

const A = 'tenantA';
const B = 'tenantB';
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-suru',
    storage: { rules: readFileSync('../../storage.rules', 'utf8') },
  });
});
afterAll(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const bytes = new Uint8Array([1, 2, 3]);
    await uploadBytes(ref(ctx.storage(), `tenants/${A}/logo`), bytes, {
      contentType: 'image/webp',
    });
    await uploadBytes(ref(ctx.storage(), `tenants/${B}/logo`), bytes, {
      contentType: 'image/webp',
    });
    await uploadBytes(ref(ctx.storage(), `tenants/${A}/other`), bytes, {
      contentType: 'image/webp',
    });
  });
});

const as = (role: Role | null, tenant = A) =>
  env.authenticatedContext('u1', role ? { t: { [tenant]: role } } : {}).storage();
const anon = () => env.unauthenticatedContext().storage();
const logo = (st: ReturnType<typeof as>, t = A) => ref(st, `tenants/${t}/logo`);
const bytes = (n: number) => new Uint8Array(n).fill(7);
const webp = { contentType: 'image/webp' };

describe('storage: işletme logosu', () => {
  for (const role of ROLES) {
    it(`${role}: okur`, async () => {
      await assertSucceeds(getBytes(logo(as(role))));
    });
    it(`${role}: ${role === 'owner' ? 'yazar ve siler' : 'yazamaz, silemez'}`, async () => {
      const st = as(role);
      if (role === 'owner') {
        await assertSucceeds(uploadBytes(logo(st), bytes(1000), webp));
        await assertSucceeds(deleteObject(logo(st)));
      } else {
        await assertFails(uploadBytes(logo(st), bytes(1000), webp));
        await assertFails(deleteObject(logo(st)));
      }
    });
  }

  it('owner: jpeg kabul, png/svg/gif ve türsüz yükleme reddedilir', async () => {
    const st = as('owner');
    await assertSucceeds(uploadBytes(logo(st), bytes(100), { contentType: 'image/jpeg' }));
    for (const contentType of ['image/png', 'image/svg+xml', 'image/gif', 'text/html', '']) {
      await assertFails(uploadBytes(logo(st), bytes(100), { contentType }));
    }
  });

  it('owner: boyut sınırı 200 KB (sınır dahil, üstü red)', async () => {
    const st = as('owner');
    await assertSucceeds(uploadBytes(logo(st), bytes(200 * 1024), webp));
    await assertFails(uploadBytes(logo(st), bytes(200 * 1024 + 1), webp));
  });

  it("başka işletmenin owner'ı ve üyesi okuyamaz, yazamaz, silemez", async () => {
    for (const role of ['owner', 'worker'] as const) {
      const st = as(role, B); // B işletmesinde yetkili, A'ya erişmeye çalışıyor
      await assertFails(getBytes(logo(st, A)));
      await assertFails(uploadBytes(logo(st, A), bytes(100), webp));
      await assertFails(deleteObject(logo(st, A)));
    }
  });

  it('üyeliği olmayan ve kimliksiz kullanıcı erişemez', async () => {
    for (const st of [as(null), anon()]) {
      await assertFails(getBytes(logo(st)));
      await assertFails(uploadBytes(logo(st), bytes(100), webp));
      await assertFails(deleteObject(logo(st)));
    }
  });

  it('geçersiz rol değeri yetki vermez', async () => {
    const st = env.authenticatedContext('u1', { t: { [A]: 'root' } }).storage();
    // 'root' bir rol sayılmaz: ne okuma ne yazma açılır
    await assertFails(getBytes(logo(st)));
    await assertFails(uploadBytes(logo(st), bytes(100), webp));
    await assertFails(deleteObject(logo(st)));
  });

  it('logo dışındaki yollar herkese kapalı (owner dahil)', async () => {
    const st = as('owner');
    await assertFails(getBytes(ref(st, `tenants/${A}/other`)));
    await assertFails(uploadBytes(ref(st, `tenants/${A}/photos/x`), bytes(10), webp));
    await assertFails(uploadBytes(ref(st, `tenants/${A}/logo/nested`), bytes(10), webp));
    await assertFails(uploadBytes(ref(st, `random/file`), bytes(10), webp));
  });
});
