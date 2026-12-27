import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { GeoPoint } from '@suru/domain';

/**
 * Harita zemini. Anahtar varsa Esri uydu görüntüsü (ArcGIS Location Platform), yoksa
 * OpenStreetMap sokak haritası. Karolar çevrimdışı saklanmaz; sınır alma GPS ile yine çalışır.
 */
const ESRI_KEY = import.meta.env.VITE_ESRI_API_KEY;
const TILES = ESRI_KEY
  ? {
      url: `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${encodeURIComponent(ESRI_KEY)}`,
      attribution: 'Powered by Esri · Maxar, Earthstar Geographics',
    }
  : {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '© OpenStreetMap',
    };
/** Sınır yokken Türkiye geneli. */
const HOME: L.LatLngTuple = [39, 35];

interface Props {
  points: GeoPoint[];
  label: string;
  /** Haritaya dokunulduğunda köşe ekler; verilmezse harita salt okunur. */
  onAdd?: (point: GeoPoint) => void;
}

export function ParcelMap({ points, label, onAdd }: Props) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>();
  const shapes = useRef<L.LayerGroup>();
  const add = useRef(onAdd);
  add.current = onAdd;
  const fitted = useRef(false);

  useEffect(() => {
    const m = L.map(node.current!, { center: HOME, zoom: 5 });
    L.tileLayer(TILES.url, { attribution: TILES.attribution, maxZoom: 19 }).addTo(m);
    m.on('click', (e: L.LeafletMouseEvent) =>
      add.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }),
    );
    shapes.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      fitted.current = false;
    };
  }, []);

  useEffect(() => {
    const m = map.current!;
    const layer = shapes.current!;
    layer.clearLayers();
    const latlngs = points.map((p) => [p.lat, p.lng] as L.LatLngTuple);
    if (latlngs.length >= 3) L.polygon(latlngs, { className: 'parcel-shape' }).addTo(layer);
    for (const p of latlngs)
      L.circleMarker(p, { radius: 6, className: 'parcel-corner' }).addTo(layer);
    const last = latlngs.at(-1);
    if (!last) return;
    // İlk çizimde tümünü göster; sonra yalnızca ekran dışında kalan yeni köşeye kay.
    if (!fitted.current) m.fitBounds(L.latLngBounds(latlngs), { maxZoom: 17 });
    else if (!m.getBounds().contains(last)) m.panTo(last);
    fitted.current = true;
  }, [points]);

  return (
    <div
      ref={node}
      role="application"
      aria-label={label}
      className="relative z-0 h-80 w-full overflow-hidden rounded-row border border-line"
    />
  );
}
