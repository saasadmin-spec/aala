import type { GeoPoint } from '../schemas/business';

/**
 * Parsel geometrisi (saf). Aile işletmesi parselleri küçük olduğundan düzlem yaklaşımı yeterlidir;
 * sonuç tapu alanının yerine geçmez.
 */
const METERS_PER_DEGREE = 111_320;

/** Alan, dekar (1 dekar = 1.000 m²), 2 ondalık. Üçten az noktada 0. */
export function areaDecare(points: readonly GeoPoint[]): number {
  if (points.length < 3) return 0;
  const lat0 = points[0]!.lat;
  const lng0 = points[0]!.lng;
  const east = METERS_PER_DEGREE * Math.cos((lat0 * Math.PI) / 180);
  const xy = points.map(
    (p) => [(p.lng - lng0) * east, (p.lat - lat0) * METERS_PER_DEGREE] as const,
  );
  const twice = xy.reduce((sum, [x, y], i) => {
    const [nx, ny] = xy[(i + 1) % xy.length]!;
    return sum + x * ny - nx * y;
  }, 0);
  return Math.round(Math.abs(twice) / 2 / 10) / 100;
}

const valid = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** Kapanış noktası ilkinin tekrarıysa atılır. */
function ring(points: GeoPoint[]): GeoPoint[] | undefined {
  const [first, last] = [points[0], points.at(-1)];
  if (first && last && points.length > 1 && first.lat === last.lat && first.lng === last.lng)
    points = points.slice(0, -1);
  return points.length >= 3 && points.length <= 500 ? points : undefined;
}

/** GeoJSON içindeki ilk çokgenin dış halkası. */
function fromJson(value: unknown): GeoPoint[] | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const node = value as {
    type?: string;
    coordinates?: unknown;
    geometry?: unknown;
    features?: unknown;
  };
  if (node.type === 'Polygon' || node.type === 'MultiPolygon') {
    let coords = node.coordinates as unknown[];
    if (node.type === 'MultiPolygon') coords = coords?.[0] as unknown[];
    const outer = coords?.[0];
    if (!Array.isArray(outer)) return undefined;
    const points = outer.map((c: unknown) => {
      const [lng, lat] = Array.isArray(c) ? (c as unknown[]) : [];
      return { lat: Number(lat), lng: Number(lng) };
    });
    return points.every((p) => valid(p.lat, p.lng)) ? ring(points) : undefined;
  }
  if (node.geometry) return fromJson(node.geometry);
  return Array.isArray(node.features) ? fromJson(node.features[0]) : undefined;
}

/** Parsel sorgudan indirilen GeoJSON veya KML dosyasından sınır. Anlaşılamazsa `undefined`. */
export function parseBoundary(text: string): GeoPoint[] | undefined {
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) {
    try {
      return fromJson(JSON.parse(trimmed));
    } catch {
      return undefined;
    }
  }
  const block = /<coordinates>([\s\S]*?)<\/coordinates>/i.exec(trimmed)?.[1];
  if (!block) return undefined;
  const points = block
    .trim()
    .split(/\s+/)
    .map((pair) => {
      const [lng, lat] = pair.split(',').map(Number);
      return { lat: lat ?? NaN, lng: lng ?? NaN };
    });
  return points.every((p) => valid(p.lat, p.lng)) ? ring(points) : undefined;
}
