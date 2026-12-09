import { describe, expect, it } from 'vitest';
import { EVENT_TYPES } from '../schemas/events';
import { ROLES } from '../schemas/tenant';
import {
  ACTIONS,
  PERMISSIONS,
  VET_EVENT_TYPES,
  canWriteEventType,
  can,
  isCropEventType,
} from './permissions';

describe('rol yetkileri (docs/02 tablosu)', () => {
  it('owner her işlemi yapabilir', () => {
    for (const a of ACTIONS) expect(can('owner', a), a).toBe(true);
  });
  it('advisor salt okunur: yazma yetkisi yok, finans okuyabilir', () => {
    for (const a of ACTIONS) {
      if (a.endsWith('.write') || a.endsWith('.update') || a.endsWith('createDelete'))
        expect(can('advisor', a), a).toBe(false);
    }
    expect(can('advisor', 'finance.read')).toBe(true);
    expect(can('advisor', 'tenant.read')).toBe(true);
  });
  it('worker finansı okuyamaz/yazamaz; hayvan ekleyip çıkaramaz; olay yazar', () => {
    expect(can('worker', 'finance.read')).toBe(false);
    expect(can('worker', 'finance.write')).toBe(false);
    expect(can('worker', 'animal.createDelete')).toBe(false);
    expect(can('worker', 'event.write')).toBe(true);
  });
  it('yalnızca owner ayar ve üye yönetir', () => {
    for (const r of ROLES.filter((r) => r !== 'owner')) {
      expect(can(r, 'tenant.update'), r).toBe(false);
      expect(can(r, 'members.write'), r).toBe(false);
    }
  });
  it('protokolü owner, manager ve vet düzenler', () => {
    expect(PERMISSIONS['protocol.write']).toEqual(['owner', 'manager', 'vet']);
  });
  it('vet yalnızca sağlık olaylarını yazar', () => {
    for (const t of VET_EVENT_TYPES) expect(canWriteEventType('vet', t), t).toBe(true);
    expect(canWriteEventType('vet', 'milk_session')).toBe(false);
    expect(canWriteEventType('vet', 'sale')).toBe(false);
    expect(canWriteEventType('vet', 'sowing')).toBe(false);
  });
  it('advisor hiçbir olayı yazamaz; worker/manager her türü yazar', () => {
    const all = [
      ...EVENT_TYPES.livestock,
      ...EVENT_TYPES.equipment,
      ...EVENT_TYPES.feed,
      ...EVENT_TYPES.crop,
    ];
    for (const t of all) {
      expect(canWriteEventType('advisor', t)).toBe(false);
      expect(canWriteEventType('worker', t)).toBe(true);
      expect(canWriteEventType('manager', t)).toBe(true);
    }
  });
  it('crop olay türleri tanınır', () => {
    for (const t of EVENT_TYPES.crop) expect(isCropEventType(t)).toBe(true);
    expect(isCropEventType('calving')).toBe(false);
  });
});
