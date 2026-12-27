import { describe, expect, it } from 'vitest';
import { assignEquipment, toActions, type VoiceAction } from './actions';
import { matchEquipment, type KnownEquipment } from './equipment';
import type { ToolCall } from './tools';

const list: KnownEquipment[] = [
  {
    id: 'mix',
    name: 'Yem karma makinesi',
    type: 'mixer_wagon',
    aliases: [],
    plans: [
      { id: 'oil', title: 'Yağlama' },
      { id: 'blade', title: 'Bıçak kontrolü' },
    ],
  },
  { id: 't1', name: 'Kırmızı traktör', type: 'tractor', aliases: [], plans: [] },
  { id: 't2', name: 'Mavi traktör', type: 'tractor', aliases: [], plans: [] },
];

const run = (type: string, equipmentRef: string, payload: object = {}) => {
  const call: ToolCall = {
    tool: 'record_events',
    args: {
      transcript: 'söylenen',
      events: [{ type, equipmentRef, animalRefs: [], date: '2026-03-01', payload }],
    },
  };
  const [action] = toActions([call], [], '2026-03-01', list);
  return action as Extract<VoiceAction, { kind: 'record' }>;
};

describe('ekipman eşleme', () => {
  it('ek almış söyleyiş, tür sözcüğü ve ad', () => {
    expect(matchEquipment('karma makinesinin', list)).toEqual(['mix']);
    expect(matchEquipment('mavi traktör', list)).toEqual(['t2']);
    expect(matchEquipment('traktör', list)).toEqual(['t1', 't2']);
    expect(matchEquipment('pompa', list)).toEqual([]);
  });

  it('sayaç ve arıza kaydı doğrudan karta gider', () => {
    const [meter] = run('hour_meter', 'mikser', { hours: 1250 }).items;
    expect(meter).toMatchObject({ draft: { equipmentId: 'mix', payload: { hours: 1250 } } });
    expect(meter).toMatchObject({ unknown: [], invalid: [] });
    const [broken] = run('breakdown', 'mavi traktör').items;
    expect(broken).toMatchObject({ unknown: [], invalid: [] });
    expect(broken!.draft.payload).toEqual({ description: 'söylenen' });
  });

  it('bakım adı eşleşirse plan bağlanır; onarım sorulmaz', () => {
    const [oil] = run('maintenance_done', 'mikser', { planRef: 'yağlama' }).items;
    expect(oil).toMatchObject({ draft: { payload: { planId: 'oil' } }, unknown: [] });
    const [repair] = run('maintenance_done', 'mikser', { planRef: 'onarım' }).items;
    expect(repair).toMatchObject({ unknown: [] });
    expect(repair!.draft.payload).not.toHaveProperty('planId');
  });

  it('bakım belli değilse sorulur; seçilen plan ya da onarım yazılır', () => {
    const [item] = run('maintenance_done', 'mikser').items;
    expect(item!.unknown).toMatchObject([{ kind: 'plan', candidates: ['oil', 'blade'] }]);
    expect(assignEquipment(item!, 'blade', list)).toMatchObject({
      draft: { payload: { planId: 'blade' } },
      unknown: [],
    });
    expect(assignEquipment(item!, '', list).draft.payload).not.toHaveProperty('planId');
  });

  it('makine belirsizse sorulur, seçilince bakım da sorulur', () => {
    const [item] = run('maintenance_done', 'makine').items;
    expect(item!.unknown).toMatchObject([{ kind: 'equipment' }]);
    const chosen = assignEquipment(item!, 'mix', list);
    expect(chosen.draft).toMatchObject({ equipmentId: 'mix' });
    expect(chosen.unknown).toMatchObject([{ kind: 'plan' }]);
  });
});
