/**
 * Yalnızca emulator + uçtan uca test: herd-pilot fikstürünü bugüne kaydırıp yazar (uygulama kodu
 * içe aktarmaz, derlemeye girmez).
 */
import {
  addDays,
  diffDays,
  planNewAnimal,
  timestampIstanbul,
  todayIstanbul,
  type DomainEvent,
} from '@suru/domain';
import { HERD_PILOT_TODAY, herdPilot } from '../../../../tests/fixtures/herd-pilot';
import { authStore } from '../auth';
import { applyOps } from '../data/applyOps';
import { createRecordService } from '../data/records';
import { db } from '../firebase/client';

export async function seedHerd(): Promise<number> {
  const { activeTenantId: tenantId, user } = authStore.getState();
  if (import.meta.env.VITE_USE_EMULATORS !== 'true' || !tenantId || !user)
    throw new Error('Yalnızca emulator oturumunda çalışır');
  const today = todayIstanbul(new Date());
  const offset = diffDays(today, HERD_PILOT_TODAY);
  const shift = <T>(value: T): T =>
    JSON.parse(
      JSON.stringify(value).replace(
        /"(\d{4}-\d{2}-\d{2})/g,
        (_m, date: string) => `"${addDays(date, offset)}`,
      ),
    ) as T;
  const settings = await createRecordService({ db, tenantId, userId: user.uid }).settings();
  const clock = { today, now: timestampIstanbul(new Date()), settings };
  for (const animal of herdPilot.animals) {
    const events = herdPilot.events
      .filter((e) => e.animalIds?.includes(animal.id))
      .map((e) => ({ ...shift(e), createdBy: user.uid }) as DomainEvent);
    await applyOps(db, tenantId, planNewAnimal(shift(animal), events, clock));
  }
  return herdPilot.animals.length;
}
