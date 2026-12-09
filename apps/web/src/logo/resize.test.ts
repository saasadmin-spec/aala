import { describe, expect, it } from 'vitest';
import { squareCrop } from './resize';

describe('squareCrop', () => {
  it('yatay görsel: sağdan soldan eşit kırpılır', () => {
    expect(squareCrop(400, 200)).toEqual({ sx: 100, sy: 0, side: 200 });
  });
  it('dikey görsel: alttan üstten eşit kırpılır', () => {
    expect(squareCrop(200, 500)).toEqual({ sx: 0, sy: 150, side: 200 });
  });
  it('kare görsel olduğu gibi; tek sayıda piksel aşağı yuvarlanır', () => {
    expect(squareCrop(300, 300)).toEqual({ sx: 0, sy: 0, side: 300 });
    expect(squareCrop(301, 200)).toEqual({ sx: 50, sy: 0, side: 200 });
  });
  it('boş görsel: kenar 0', () => {
    expect(squareCrop(0, 100).side).toBe(0);
  });
});
