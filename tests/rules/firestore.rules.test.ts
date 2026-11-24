import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, it } from 'vitest';
import {
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-suru',
    firestore: { rules: readFileSync('../../firestore.rules', 'utf8') },
  });
});
afterAll(async () => env?.cleanup());

describe('varsayılan kapalı kurallar', () => {
  it('kimliksiz okuma reddedilir', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(db, 'tenants/t1/summary/current')));
  });
  it('kimliksiz yazma reddedilir', async () => {
    const db = env.unauthenticatedContext().firestore();
    await assertFails(setDoc(doc(db, 'tenants/t1/events/e1'), { a: 1 }));
  });
  it('giriş yapmış ama üye olmayan kullanıcı okuyamaz', async () => {
    const db = env.authenticatedContext('u1').firestore();
    await assertFails(getDoc(doc(db, 'tenants/t1/summary/current')));
  });
});
