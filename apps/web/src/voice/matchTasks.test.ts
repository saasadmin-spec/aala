import { describe, expect, it } from 'vitest';
import { matchTasks } from './matchTasks';

const tasks = [
  { label: 'Kuruya ayır Pamuk (0203)' },
  { label: 'Kuruya ayır Benekli (0147)' },
  { label: 'Gebelik muayenesi Pamuk (0203)' },
];

describe('matchTasks', () => {
  it('en çok sözcüğü tutan görevler', () => {
    expect(matchTasks("Pamuk'un kuruya ayırma işi", tasks)).toEqual([tasks[0]]);
    expect(matchTasks('kuruya ayırdım', tasks)).toEqual([tasks[0], tasks[1]]);
    expect(matchTasks('sulama', tasks)).toEqual([]);
  });
});
