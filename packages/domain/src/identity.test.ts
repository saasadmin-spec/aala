import { describe, expect, it } from 'vitest';
import {
  buildAliasIndex,
  deriveShortTag,
  normalizeAlias,
  normalizeEarTag,
  resolveAnimalRef,
  type AliasSource,
  suggestAnimals,
} from './identity';

describe('normalizeAlias', () => {
  it('SARIKIZ, sarıkız, Sarı kız aynı anahtara iner', () => {
    const keys = new Set(
      ['SARIKIZ', 'sarıkız', 'Sarı kız', ' Sarıkız ', 'SARI-KIZ', "Sarı'kız"].map(normalizeAlias),
    );
    expect([...keys]).toEqual(['sarikiz']);
  });
  it('Sarı ile Sarıkız çakışmaz', () =>
    expect(normalizeAlias('Sarı')).not.toBe(normalizeAlias('Sarıkız')));
  it('Türkçe büyük/küçük harf: İ ve I doğru', () => {
    expect(normalizeAlias('İNEK')).toBe('inek');
    expect(normalizeAlias('IŞIK')).toBe('isik');
    expect(normalizeAlias('ışık')).toBe('isik');
  });
  it('ğ ş ç ö ü katlanır, aksanlı harfler (â î û) temizlenir', () => {
    expect(normalizeAlias('Çiğdem')).toBe('cigdem');
    expect(normalizeAlias('Güneş Öküz')).toBe('gunesokuz');
    expect(normalizeAlias('Dâvud')).toBe('davud');
  });
  it('rakamlar korunur, yalnızca noktalama boş anahtar verir', () => {
    expect(normalizeAlias('Dana 2')).toBe('dana2');
    expect(normalizeAlias('...')).toBe('');
  });
});

describe('küpe', () => {
  it('shortTag son 4 hane', () => expect(deriveShortTag('TR100000000312')).toBe('0312'));
  it('normalizeEarTag biçimleri', () => {
    expect(normalizeEarTag('TR100000000312')).toBe('TR100000000312');
    expect(normalizeEarTag('tr 1000 0000 0312')).toBe('TR100000000312');
    expect(normalizeEarTag('TR-100000000312')).toBe('TR100000000312');
    expect(normalizeEarTag('100000000312')).toBe('TR100000000312');
  });
  it('geçersiz küpe null', () => {
    expect(normalizeEarTag('TR12345')).toBeNull();
    expect(normalizeEarTag('TR1000000003123')).toBeNull();
    expect(normalizeEarTag('Sarıkız')).toBeNull();
    expect(normalizeEarTag('')).toBeNull();
  });
});

const herd: AliasSource[] = [
  {
    id: 'a1',
    name: 'Sarıkız',
    aliases: ['Sarı', 'Sarı kız'],
    earTag: 'TR100000000312',
    active: true,
  },
  { id: 'a2', name: 'Sarıbaş', aliases: ['Sarı'], earTag: 'TR100000000147', active: true },
  { id: 'a3', name: 'Benekli', aliases: [], earTag: 'TR100000000455', active: true },
  { id: 'a4', name: 'Pamuk', aliases: ['Pamuğum'], earTag: 'TR200000000312', active: true },
  { id: 'a5', name: 'Karabaş', aliases: [], earTag: 'TR100000000999', active: false },
];

describe('buildAliasIndex', () => {
  const idx = buildAliasIndex(herd);
  it('çakışmasız anahtarlar dizinde', () => {
    expect(idx.index['sarikiz']).toBe('a1');
    expect(idx.index['benekli']).toBe('a3');
    expect(idx.index['pamugum']).toBe('a4');
  });
  it('çakışan anahtar dizinden çıkar, çakışma listesine girer', () => {
    expect(idx.index['sari']).toBeUndefined();
    expect(idx.collisions['sari']).toEqual(['a1', 'a2']);
  });
  it('aynı hayvanın tekrarlayan takma adı çakışma değil', () => {
    expect(idx.collisions['sarikiz']).toBeUndefined();
  });
  it('pasif hayvan dizine girmez', () => {
    expect(idx.index['karabas']).toBeUndefined();
    expect(idx.byEarTag['TR100000000999']).toBeUndefined();
  });
  it('aynı kısa küpe iki hayvanda belirsiz', () =>
    expect(idx.byShortTag['0312']).toEqual(['a1', 'a4']));
  it('boş hayvan listesi', () =>
    expect(buildAliasIndex([])).toEqual({
      index: {},
      collisions: {},
      byShortTag: {},
      byEarTag: {},
    }));
});

describe('resolveAnimalRef', () => {
  const idx = buildAliasIndex(herd);
  it('takma ad', () => {
    expect(resolveAnimalRef('Sarıkız', idx)).toEqual({ kind: 'match', animalId: 'a1' });
    expect(resolveAnimalRef('BENEKLİ', idx)).toEqual({ kind: 'match', animalId: 'a3' });
  });
  it('çakışan takma ad belirsiz ("Sarı tohumlandı")', () =>
    expect(resolveAnimalRef('Sarı', idx)).toEqual({ kind: 'ambiguous', animalIds: ['a1', 'a2'] }));
  it('kısa küpe sıfırla tamamlanır', () =>
    expect(resolveAnimalRef('147', idx)).toEqual({ kind: 'match', animalId: 'a2' }));
  it('belirsiz kısa küpe', () =>
    expect(resolveAnimalRef('312', idx)).toEqual({ kind: 'ambiguous', animalIds: ['a1', 'a4'] }));
  it('tam küpe (TR olmadan da)', () => {
    expect(resolveAnimalRef('TR100000000455', idx)).toEqual({ kind: 'match', animalId: 'a3' });
    expect(resolveAnimalRef('200000000312', idx)).toEqual({ kind: 'match', animalId: 'a4' });
  });
  it('eşleşme yok', () => {
    expect(resolveAnimalRef('Kırmızı', idx)).toEqual({ kind: 'none' });
    expect(resolveAnimalRef('9999', idx)).toEqual({ kind: 'none' });
    expect(resolveAnimalRef('Karabaş', idx)).toEqual({ kind: 'none' });
    expect(resolveAnimalRef('  ', idx)).toEqual({ kind: 'none' });
  });
});

describe('suggestAnimals', () => {
  const idx = buildAliasIndex([
    { id: '1', name: 'Benekli', aliases: [], active: true },
    { id: '2', name: 'Gül', aliases: [], active: true },
  ]);
  it('tek harf farkı önerilir; kısa ad ve rakam önerilmez', () => {
    expect(suggestAnimals('Benekl', idx)).toEqual(['1']);
    expect(suggestAnimals('Benekliy', idx)).toEqual(['1']);
    expect(suggestAnimals('Banekli', idx)).toEqual(['1']);
    expect(suggestAnimals('Bnkli', idx)).toEqual([]);
    expect(suggestAnimals('Gül', idx)).toEqual([]);
    expect(suggestAnimals('1234', idx)).toEqual([]);
  });
});
