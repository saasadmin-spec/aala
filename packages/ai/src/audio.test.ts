import { afterEach, describe, expect, it, vi } from 'vitest';
import { transcriptOf, wordErrorRate } from './score';
import { VertexProvider } from './vertex';

describe('wordErrorRate', () => {
  it('aynı ifade 0, noktalama ve büyük/küçük harf yok sayılır', () => {
    expect(wordErrorRate('Sarıkız, dün tohumlandı.', 'sarıkız dün TOHUMLANDI')).toBe(0);
  });
  it('Türkçe büyük İ/I küçük harfe doğru çevrilir', () => {
    expect(wordErrorRate('IŞIK İNEK', 'ışık inek')).toBe(0);
  });
  it('bir yanlış sözcük 1/3', () => {
    expect(wordErrorRate('Sarıkız dün tohumlandı', 'Sarıkız bugün tohumlandı')).toBeCloseTo(1 / 3);
  });
  it('boş referans: boş çıktı 0, dolu çıktı 1', () => {
    expect(wordErrorRate('', '')).toBe(0);
    expect(wordErrorRate('', 'bir')).toBe(1);
  });
});

describe('transcriptOf', () => {
  it('ilk dolu transcript alanını verir, yoksa undefined', () => {
    expect(transcriptOf([{ tool: 'undo_last', args: { transcript: 'sonuncuyu geri al' } }])).toBe(
      'sonuncuyu geri al',
    );
    expect(transcriptOf([{ tool: 'undo_last', args: {} }])).toBeUndefined();
  });
});

describe('VertexProvider ses girdisi', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('sesi inlineData olarak, bağlamdan önce gönderir', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ functionCall: { name: 'undo_last', args: { transcript: 'geri al' } } }],
            },
          },
        ],
        usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 2 },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const p = new VertexProvider({
      project: 'p',
      location: 'europe-west3',
      model: 'm',
      systemPrompt: 'sys',
      getToken: async () => 'tok',
    });
    const res = await p.interpret({
      audio: { mimeType: 'audio/mp4', dataBase64: 'QUJD' },
      context: { today: '2026-12-18', animals: [] },
    });
    const body = JSON.parse((fetchMock.mock.calls[0]?.[1] as { body: string }).body) as {
      contents: { parts: Record<string, unknown>[] }[];
    };
    const parts = body.contents[0]?.parts ?? [];
    expect(parts[0]).toEqual({ inlineData: { mimeType: 'audio/mp4', data: 'QUJD' } });
    expect(String(parts[1]?.text)).toContain('(ses kaydı)');
    expect(res.toolCalls).toEqual([{ tool: 'undo_last', args: { transcript: 'geri al' } }]);
  });
});
