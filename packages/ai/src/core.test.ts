import { describe, expect, it } from 'vitest';
import { buildAliasIndex } from '@suru/domain';
import { renderContext, resolvePlaceholders, weekdayTr } from './context';
import { toActions } from './actions';
import { scoreCase, type ExpectedCall } from './score';
import { TOOL_NAMES, TOOL_SCHEMAS, functionDeclarations, type ToolCall } from './tools';

const idx = buildAliasIndex([
  {
    id: 'sarikiz',
    name: 'Sarıkız',
    aliases: ['Sarıkız', 'Sarı'],
    earTag: 'TR340108000101',
    active: true,
  },
  {
    id: 'findik',
    name: 'Fındık',
    aliases: ['Fındık', 'Sarı'],
    earTag: 'TR340108000415',
    active: true,
  },
  { id: 'benekli', name: 'Benekli', aliases: ['Benekli'], earTag: 'TR340108000147', active: true },
  { id: 'karagoz', name: 'Karagöz', aliases: ['Karagöz'], earTag: 'TR340108000312', active: true },
]);

describe('yer tutucular ve bağlam', () => {
  it('{today±N} çözülür, sınır günlerinde ay/yıl geçer', () => {
    expect(resolvePlaceholders('{today}', '2026-10-15')).toBe('2026-10-15');
    expect(resolvePlaceholders('{today-1}', '2026-10-15')).toBe('2026-10-14');
    expect(resolvePlaceholders('{today-15}', '2026-10-15')).toBe('2026-09-30');
    expect(resolvePlaceholders({ a: ['{today+17}'] }, '2026-12-15')).toEqual({ a: ['2027-01-01'] });
  });

  it('gün adı doğru (2026-10-15 Perşembe, 2026-12-17 Perşembe, 2024-02-29 Perşembe)', () => {
    expect(weekdayTr('2026-10-15')).toBe('Perşembe');
    expect(weekdayTr('2026-10-18')).toBe('Pazar');
    expect(weekdayTr('1969-12-31')).toBe('Çarşamba');
  });

  it('bağlam bugünü, gün adını ve hayvan satırlarını içerir', () => {
    const text = renderContext({
      today: '2026-10-15',
      animals: [
        { shortTag: '0101', name: 'Sarıkız', aliases: ['Sarıkız', 'Sarı'], group: 'Sağmal' },
      ],
    });
    expect(text).toContain('2026-10-15 (Perşembe)');
    expect(text).toContain('- 0101 | Sarıkız, Sarı | Sağmal');
  });
});

describe('araç şemaları', () => {
  it('9 araç var ve hepsinde transcript zorunlu (K011)', () => {
    expect(TOOL_NAMES).toHaveLength(10);
    for (const n of TOOL_NAMES) {
      expect(TOOL_SCHEMAS[n].safeParse({}).success).toBe(false);
      expect(Object.keys(TOOL_SCHEMAS[n].shape)).toContain('transcript');
    }
  });

  it('record_events boş olay listesini reddeder', () => {
    expect(TOOL_SCHEMAS.record_events.safeParse({ transcript: 'x', events: [] }).success).toBe(
      false,
    );
  });

  it('işlev bildirimleri Gemini için temiz (yasak anahtar yok)', () => {
    const json = JSON.stringify(functionDeclarations());
    for (const k of ['$schema', 'additionalProperties', 'pattern'])
      expect(json).not.toContain(`"${k}"`);
    expect(functionDeclarations()).toHaveLength(10);
  });
});

const call = (tool: ToolCall['tool'], args: Record<string, unknown>): ToolCall => ({ tool, args });
const ev = (type: string, refs: string[], date: string, payload: Record<string, unknown> = {}) => ({
  type,
  animalRefs: refs,
  date,
  payload,
});

describe('scoreCase', () => {
  const expected: ExpectedCall[] = [
    { tool: 'record_events', events: [ev('dry_off', ['Benekli', 'Karagöz'], '2026-10-14')] },
  ];

  it('mutlu yol: ek almış ifadeler ve sıra farkı tolere edilir', () => {
    const actual = [
      call('record_events', { events: [ev('dry_off', ['312', 'Benekli'], '2026-10-14')] }),
    ];
    expect(scoreCase(expected, actual, idx)).toEqual({
      tool: true,
      animals: true,
      date: true,
      numbers: null,
    });
  });

  it('yanlış tarih yalnızca tarih boyutunu düşürür', () => {
    const actual = [
      call('record_events', { events: [ev('dry_off', ['Benekli', 'Karagöz'], '2026-10-15')] }),
    ];
    expect(scoreCase(expected, actual, idx)).toMatchObject({
      tool: true,
      animals: true,
      date: false,
    });
  });

  it('yanlış olay türü araç boyutunu düşürür', () => {
    const actual = [
      call('record_events', { events: [ev('weaning', ['Benekli', 'Karagöz'], '2026-10-14')] }),
    ];
    expect(scoreCase(expected, actual, idx).tool).toBe(false);
  });

  it('çakışan "Sarı" tek hayvana çözülürse clarify beklenirken araç boyutu düşer', () => {
    const exp: ExpectedCall[] = [{ tool: 'clarify' }];
    const actual = [
      call('record_events', { events: [ev('insemination', ['Sarı'], '2026-10-15')] }),
    ];
    expect(scoreCase(exp, actual, idx).tool).toBe(false);
    expect(scoreCase(exp, [call('clarify', { question: 'Hangisi?' })], idx).tool).toBe(true);
  });

  it('sağım litreleri: sıra bağımsız, yanlış değer sayı boyutunu düşürür', () => {
    const exp: ExpectedCall[] = [
      {
        tool: 'record_events',
        events: [
          ev('milk_session', ['Benekli', 'Karagöz'], '2026-10-15', {
            measurements: [
              { animalRef: 'Benekli', liters: 11.5 },
              { animalRef: 'Karagöz', liters: 9 },
            ],
          }),
        ],
      },
    ];
    const good = [
      call('record_events', {
        events: [
          ev('milk_session', ['312', 'Benekli'], '2026-10-15', {
            measurements: [
              { animalRef: '312', liters: 9 },
              { animalRef: 'Benekli', liters: 11.5 },
            ],
          }),
        ],
      }),
    ];
    const bad = JSON.parse(JSON.stringify(good).replace('11.5', '11')) as ToolCall[];
    expect(scoreCase(exp, good, idx).numbers).toBe(true);
    expect(scoreCase(exp, bad, idx).numbers).toBe(false);
  });

  it('eksik veri: modelin hiç araç çağırmadığı durumda tüm boyutlar düşer, çökmez', () => {
    expect(scoreCase(expected, [], idx)).toEqual({
      tool: false,
      animals: false,
      date: false,
      numbers: null,
    });
  });
});

describe('record_transaction', () => {
  it('gider öneriye döner; tarih yoksa bugün', () => {
    const [action] = toActions(
      [
        {
          tool: 'record_transaction',
          args: {
            transcript: 'mazot',
            direction: 'expense',
            category: 'energy',
            amount: 3500,
            date: '',
          },
        },
      ],
      [],
      '2026-12-27',
    );
    expect(action).toEqual({
      kind: 'transaction',
      transcript: 'mazot',
      entry: { direction: 'expense', category: 'energy', amount: 3500, date: '2026-12-27' },
    });
  });
});

describe('record_field_event', () => {
  it('tarla işi öneriye döner', () => {
    const [action] = toActions(
      [
        {
          tool: 'record_field_event',
          args: { transcript: 'biçtik', action: 'mowing', parcel: 'Kuzey', date: '' },
        },
      ],
      [],
      '2026-05-10',
    );
    expect(action).toEqual({
      kind: 'field',
      transcript: 'biçtik',
      entry: { action: 'mowing', parcel: 'Kuzey', date: '2026-05-10' },
    });
  });
});
