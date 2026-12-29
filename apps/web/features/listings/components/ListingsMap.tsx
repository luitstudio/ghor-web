'use client';

// Leaflet touches `window` at import time, so this module must only ever be loaded
// client-side — import it via next/dynamic with { ssr: false } (see BrowseScreen.tsx).
import { kindLabel, rentUnit } from '../propertyTypes';
import { SampleChip, isSampleListing } from '../sample';
import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import L from 'leaflet';
import { MapContainer, Marker, TileLayer, ZoomControl, useMap } from 'react-leaflet';
import { X } from 'lucide-react';
import { SaveButton } from '@/features/saved/components/SaveButton';
import type { MapPin } from '../api';

// Guwahati — the only launch city (root CLAUDE.md §2).
const DEFAULT_CENTER: [number, number] = [26.1445, 91.7362];
const DEFAULT_ZOOM = 12;

// OSM's public tiles are fine for dev/low traffic but their tile usage policy forbids
// heavy production use — point NEXT_PUBLIC_MAP_TILE_URL at a real provider (MapTiler,
// Stadia, etc.) before launch. Attribution is legally required by OSM's licence.
const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_ATTRIBUTION ??
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function formatRentShort(rent: number): string {
  if (rent < 1000) return `₹${rent}`;
  const k = rent / 1000;
  return `₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
}

// Rent pill pins (consumer pass): white, ink when its card is open or its listing is
// hovered. Styles live in globals.css (.ghor-pin) since divIcon HTML sits outside React.
function pinIcon(rent: number, active: boolean, offset: { dx: number; dy: number }) {
  return L.divIcon({
    className: '',
    html: `<span class="ghor-pin${active ? ' ghor-pin--active' : ''}" style="--dx:${offset.dx}px;--dy:${offset.dy}px">${formatRentShort(rent)}</span>`,
    // Zero-size anchor at the coordinate; .ghor-pin centres itself on it with a
    // translate, so pills of any width ("₹5k" vs "₹12.5k") sit exactly on the point.
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

// Listings only carry an approximate (locality-level) point, so pins in one area land on
// top of each other at city zoom. For display only, pins whose labels would overlap on
// screen are laid out as a small, tidy cluster around their shared centre — recomputed on
// every zoom, so they separate naturally as you zoom in. No coordinate is changed.
type Offset = { dx: number; dy: number };
const PIN_W = 58;
const PIN_H = 32;

function SpreadPins({ pins, onChange }: { pins: MapPin[]; onChange: (o: Map<string, Offset>) => void }) {
  const map = useMap();
  const key = pins.map((p) => p.id).join(',');
  useEffect(() => {
    const run = () => {
      const pts = pins.map((p) => ({ id: p.id, ...map.latLngToLayerPoint([p.latitude, p.longitude]) }));
      const groups: (typeof pts)[] = [];
      for (const pt of pts) {
        const hits = groups.filter((g) => g.some((o) => Math.abs(o.x - pt.x) < PIN_W && Math.abs(o.y - pt.y) < PIN_H));
        if (!hits.length) groups.push([pt]);
        else {
          const merged = hits.flat().concat(pt);
          for (const h of hits) groups.splice(groups.indexOf(h), 1);
          groups.push(merged);
        }
      }
      const out = new Map<string, Offset>();
      for (const g of groups) {
        if (g.length < 2) continue;
        const cx = g.reduce((n, p) => n + p.x, 0) / g.length;
        const cy = g.reduce((n, p) => n + p.y, 0) / g.length;
        const n = g.length;
        const cols = n <= 2 ? n : n <= 4 ? 2 : 3;
        const rows = Math.ceil(n / cols);
        // Stable order (west→east, north→south) so pins don't swap places between zooms.
        [...g]
          .sort((a, b) => a.y - b.y || a.x - b.x)
          .forEach((p, i) => {
            const r = Math.floor(i / cols);
            const inRow = r === rows - 1 ? n - r * cols : cols;
            const c = i % cols;
            const tx = cx + (c - (inRow - 1) / 2) * (PIN_W + 4);
            const ty = cy + (r - (rows - 1) / 2) * (PIN_H + 2);
            out.set(p.id, { dx: Math.round(tx - p.x), dy: Math.round(ty - p.y) });
          });
      }
      onChange(out);
    };
    run();
    map.on('zoomend', run);
    return () => {
      map.off('zoomend', run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

// Fit the viewport to the current pin set whenever the filtered set changes, and again
// when the container is resized (phone rotation, desktop window resize).
function FitToPins({ pins }: { pins: MapPin[] }) {
  const map = useMap();
  const [size, setSize] = useState(0);
  useEffect(() => {
    const el = map.getContainer();
    const ro = new ResizeObserver(() => setSize(el.clientWidth * 10000 + el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  const key = `${pins.map((p) => p.id).join(',')}@${size}`;
  useEffect(() => {
    // Leaflet caches the container size; a layout change (rotation, window resize,
    // the tab switching from hidden) leaves the viewport stale until told.
    map.invalidateSize();
    if (!pins.length) return;
    if (pins.length === 1) {
      map.setView([pins[0].latitude, pins[0].longitude], 15);
      return;
    }
    map.fitBounds(
      L.latLngBounds(pins.map((p) => [p.latitude, p.longitude])),
      { padding: [48, 48], maxZoom: 15 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

export default function ListingsMap({
  pins,
  activeId,
  onSelect,
  highlightId = null,
  className = 'h-[70vh] min-h-[420px] rounded-2xl',
}: {
  pins: MapPin[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
  /** A card hovered in the split-view list — its pin lights up without opening a preview. */
  highlightId?: string | null;
  className?: string;
}) {
  const active = useMemo(() => pins.find((p) => p.id === activeId) ?? null, [pins, activeId]);
  const [offsets, setOffsets] = useState<Map<string, Offset>>(new Map());

  return (
    <div className={`relative isolate overflow-hidden ${className}`}>
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        className="h-full w-full"
        scrollWheelZoom
        zoomControl={false}
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <ZoomControl position="topright" />
        <FitToPins pins={pins} />
        <SpreadPins pins={pins} onChange={setOffsets} />
        {pins.map((pin) => (
          <Marker
            key={pin.id}
            position={[pin.latitude, pin.longitude]}
            icon={pinIcon(pin.rent, pin.id === activeId || pin.id === highlightId, offsets.get(pin.id) ?? { dx: 0, dy: 0 })}
            zIndexOffset={pin.id === activeId || pin.id === highlightId ? 1000 : 0}
            eventHandlers={{ click: () => onSelect(pin.id) }}
            title={`${pin.title}, ${formatRentShort(pin.rent)} per ${pin.propertyType === 'pg' ? 'person per month' : 'month'}`}
          />
        ))}
      </MapContainer>

      {/* Preview card for the selected pin. */}
      {active && (
        <div className="absolute bottom-24 left-1/2 z-[1000] w-[min(340px,calc(100%-32px))] -translate-x-1/2 animate-[ghor-pop-in_180ms_cubic-bezier(0.2,0,0,1)] motion-reduce:animate-none md:bottom-auto md:left-6 md:top-6 md:translate-x-0">
          <div className="relative overflow-hidden rounded-2xl bg-white shadow-pop">
            <button
              onClick={() => onSelect(null)}
              aria-label="Close preview"
              className="absolute right-3 top-3 z-10 flex size-8 items-center justify-center rounded-full bg-white/95 text-app-ink shadow-[0_2px_4px_rgba(0,0,0,0.18)] outline-none hover:scale-[1.04] focus-visible:ring-2 focus-visible:ring-app-ink"
            >
              <X size={15} strokeWidth={2.5} aria-hidden />
            </button>
            <SaveButton key={active.id} listingId={active.id} ownerId={active.ownerId} title={active.title} className="absolute right-12 top-[5px] z-10" />
            <Link href={`/listing/${active.id}`} className="block outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-app-ink">
              <div className="relative aspect-[16/10] bg-app-subtle">
                {active.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={active.imageUrl}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                    // A failed photo falls back to the plain tile behind it, not a broken icon.
                    onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-app-muted">No photo yet</div>
                )}
                {isSampleListing(active.id) && <SampleChip variant="photo" className="absolute left-3 top-3" />}
              </div>
              <div className="px-4 pb-4 pt-3">
                <p className="truncate text-[15px] font-semibold text-app-ink">
                  {kindLabel(active.propertyType)} in {active.locality}
                </p>
                <p className="truncate text-[15px] text-app-muted">{active.title}</p>
                <p className="mt-1 text-[15px] text-app-ink">
                  <span className="font-semibold">₹{active.rent.toLocaleString('en-IN')}</span> {rentUnit(active.propertyType)}
                  <span className="text-[13px] text-app-muted"> · approximate area</span>
                </p>
              </div>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
