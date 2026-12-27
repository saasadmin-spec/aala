import { describe, expect, it } from 'vitest';
import { areaDecare, parseBoundary } from './geo';

// Ekvatorda yaklaşık 100 m × 100 m kare.
const d = 100 / 111_320;
const square = [
  { lat: 0, lng: 0 },
  { lat: 0, lng: d },
  { lat: d, lng: d },
  { lat: d, lng: 0 },
];

describe('areaDecare', () => {
  it('100 × 100 m = 10 dekar, yönden bağımsız', () => {
    expect(areaDecare(square)).toBe(10);
    expect(areaDecare([...square].reverse())).toBe(10);
  });
  it('üçten az noktada 0', () => {
    expect(areaDecare(square.slice(0, 2))).toBe(0);
  });
});

describe('parseBoundary', () => {
  const ringText = [
    [32, 39],
    [32.001, 39],
    [32.001, 39.001],
    [32, 39],
  ];
  const expected = [
    { lat: 39, lng: 32 },
    { lat: 39, lng: 32.001 },
    { lat: 39.001, lng: 32.001 },
  ];

  it('GeoJSON: Feature, FeatureCollection ve MultiPolygon', () => {
    const polygon = { type: 'Polygon', coordinates: [ringText] };
    const feature = { type: 'Feature', geometry: polygon, properties: {} };
    for (const value of [
      polygon,
      feature,
      { type: 'FeatureCollection', features: [feature] },
      { type: 'MultiPolygon', coordinates: [[ringText]] },
    ])
      expect(parseBoundary(JSON.stringify(value))).toEqual(expected);
  });
  it('KML koordinat bloğu', () => {
    const kml = `<kml><coordinates>${ringText.map((c) => `${c.join(',')},0`).join(' ')}</coordinates></kml>`;
    expect(parseBoundary(kml)).toEqual(expected);
  });
  it('anlaşılmayan veya eksik dosyada undefined', () => {
    for (const text of [
      '',
      '{bozuk',
      '<kml></kml>',
      '{"type":"Point","coordinates":[1,2]}',
      '<coordinates>32,39 32,40</coordinates>',
    ])
      expect(parseBoundary(text)).toBeUndefined();
  });
});
