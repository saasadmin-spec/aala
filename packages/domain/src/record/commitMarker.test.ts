import { describe, expect, it } from 'vitest';
import { commitMarker } from './commitMarker';
import { summaryOp, type WriteOp } from './ops';

const created: WriteOp = { op: 'set', path: 'events/new', data: {} };
const voided: WriteOp = {
  op: 'update',
  path: 'events/old',
  fields: [
    { field: ['voidedAt'], value: 't' },
    { field: ['voidedBy'], value: 'u1' },
  ],
};
const summary = summaryOp([], 't');

describe('commitMarker', () => {
  it('yeni olay: varlığı yeter; düzeltmede iptalden önce gelir', () => {
    expect(commitMarker([created, voided, summary])).toEqual({ path: 'events/new' });
    expect(commitMarker([voided, created])).toEqual({ path: 'events/new' });
  });

  it('yalnız iptal: iptal alanları eşleşmeli', () => {
    expect(commitMarker([voided, summary])).toEqual({
      path: 'events/old',
      fields: { voidedAt: 't', voidedBy: 'u1' },
    });
  });

  it('olay yoksa kanıt yok', () => {
    expect(commitMarker([summary, { op: 'set', path: 'rawInputs/r', data: {} }])).toBeUndefined();
    expect(commitMarker([])).toBeUndefined();
  });
});
