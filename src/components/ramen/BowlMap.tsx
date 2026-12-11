import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Minus } from 'lucide-react';
import type { RamenVisit } from '../../data/ramen';
import { Button } from '../ui/button';
import { GlobeSurface } from './MapMarkers';
import { MapBoundaries } from './MapBoundaries';
import { RestaurantLinks } from './RestaurantLinks';
import { regionLabels } from './region-labels';
import { closestZoom, distanceMiles, locationView, project, type GlobeView } from './globe-view';

interface Props {
  visits: RamenVisit[];
  selectedId?: string;
  onSelect: (id: string) => void;
  panelOpen: boolean;
  onOpen: (id: string, keepMapVisible?: boolean) => void;
}

const usa: GlobeView = { lon: -98, lat: 38, zoom: 1.1 };
const departure: GlobeView = { lon: 150, lat: 8, zoom: 0.53 };
export function BowlMap({ visits, selectedId, onSelect, panelOpen, onOpen }: Props) {
  const mapped = useMemo(
    () => visits.filter((v): v is RamenVisit & { coordinates: [number, number] } => !!v.coordinates),
    [visits],
  );
  const selected = mapped.find((v) => v.id === selectedId) ?? mapped[0];
  const pins = useMemo(() => {
    const places = new Map<string, (typeof mapped)[number]>();
    for (const visit of mapped) {
      const key = visit.coordinates.join(',');
      if (!places.has(key) || visit.id === selectedId) places.set(key, visit);
    }
    return [...places.values()];
  }, [mapped, selectedId]);
  const locations = useMemo(() => pins.map(pin => pin.coordinates), [pins]);
  const [streetMode, setStreetMode] = useState(false);
  const nearby = useMemo(() => selected ? pins
    .filter(pin => pin.coordinates[0] !== selected.coordinates[0] || pin.coordinates[1] !== selected.coordinates[1])
    .map(pin => ({ pin, miles: distanceMiles(selected.coordinates, pin.coordinates) }))
    .filter(({ miles }) => miles <= 100)
    .sort((a, b) => a.miles - b.miles) : [], [pins, selected]);
  const [view, setView] = useState(departure);
  const [ready, setReady] = useState(false);
  const loaded = useCallback(() => setReady(true), []);
  const [size, setSize] = useState({ width: 800, height: 520, overlay: false });
  const [measured, measure] = useState(false);
  const atlas = useRef<HTMLDivElement>(null);
  const introDone = useRef(false),
    cancelIntro = useRef<() => void>(() => {});
  const drag = useRef<{ x: number; y: number; view: GlobeView } | null>(null);
  useEffect(() => {
    const node = atlas.current;
    if (!node) return;
    const ro = new ResizeObserver(([e]) => {
      if (!e.contentRect.width || !e.contentRect.height) return;
      setSize({
        width: e.contentRect.width,
        height: e.contentRect.height,
        overlay: getComputedStyle(node).getPropertyValue('--standing-overlay').trim() === '1'
      });
      measure(true);
    });
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!ready || introDone.current || !atlas.current) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let handle = 0,
      previous = 0,
      elapsed = 0,
      visible = false;
    function stop() {
      cancelAnimationFrame(handle);
      handle = 0;
      previous = 0;
    }
    cancelIntro.current = () => {
      introDone.current = true;
      stop();
    };
    function tick(now: number) {
      if (previous) elapsed += Math.min(100, now - previous);
      previous = now;
      const t = Math.min(1, elapsed / 3300),
        ease = t * t * (3 - 2 * t);
      setView({
        lon: departure.lon + (usa.lon - departure.lon) * ease,
        lat: departure.lat + (usa.lat - departure.lat) * ease,
        zoom: departure.zoom + (usa.zoom - departure.zoom) * ease ** 2,
      });
      if (t < 1) handle = requestAnimationFrame(tick);
      else {
        introDone.current = true;
        stop();
        setView(usa);
      }
    }
    function sync() {
      stop();
      if (introDone.current) return;
      if (motion.matches) {
        introDone.current = true;
        setView(usa);
      } else if (visible && !document.hidden) handle = requestAnimationFrame(tick);
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      sync();
    });
    io.observe(atlas.current);
    sync();
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      stop();
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
    };
  }, [ready]);
  const change = (next: GlobeView) => {
    introDone.current = true;
    cancelIntro.current();
    setView(next);
  };
  const previousId = useRef(selectedId);
  useEffect(() => {
    if (selectedId !== previousId.current && selected) {
      cancelIntro.current();
      introDone.current = true;
      setView(locationView(selected.coordinates, locations));
    }
    previousId.current = selectedId;
  }, [selectedId, selected, locations]);
  if (!selected) return null;
  const streetMap = streetMode ? selected.streetMapUrl : undefined;
  const { width, height } = size;
  const inset = panelOpen && size.overlay ? width * 0.42 : 0;
  const frame = {
    width,
    height,
    cx: (width + inset) / 2,
    cy: height * 0.46,
    radius: Math.min(width - inset, height) * 0.4 * view.zoom,
  };
  const selectedPoint = project(selected.coordinates[0], selected.coordinates[1], view, frame);
  const rotate = (lon: number, lat: number) =>
    change({
      ...view,
      lon: ((((lon + 540) % 360) + 360) % 360) - 180,
      lat: Math.max(-85, Math.min(85, lat)),
    });
  function focusVisit(id: string) {
    const v = mapped.find((v) => v.id === id);
    if (v) {
      onSelect(id);
      change(locationView(v.coordinates, locations));
    }
  }
  return (
    <section className="bowl-map" aria-labelledby="map-title" data-street={!!streetMap}>
      <h2 id="map-title">{streetMap ? 'Street map' : 'Bowl globe'}</h2>
      <div
        className="atlas"
        hidden={!!streetMap}
        ref={atlas}
        role="group"
        tabIndex={0}
        aria-label="Bowl globe. Drag or use arrow keys to rotate."
        data-measured={measured || undefined}
        data-longitude={view.lon}
        data-zoom={view.zoom}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as Element).closest('button')) return;
          cancelIntro.current();
          introDone.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, view };
        }}
        onPointerMove={(e) => {
          if (drag.current)
            rotate(
              drag.current.view.lon + ((drag.current.x - e.clientX) * 70) / frame.radius,
              drag.current.view.lat + ((e.clientY - drag.current.y) * 70) / frame.radius,
            );
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          const steps: Record<string, [number, number]> = {
            ArrowRight: [15, 0],
            ArrowLeft: [-15, 0],
            ArrowUp: [0, 10],
            ArrowDown: [0, -10],
          };
          const d = steps[e.key];
          if (d) {
            e.preventDefault();
            rotate(view.lon + d[0] / view.zoom, view.lat + d[1] / view.zoom);
          }
        }}
      >
        {view.zoom < 4 && <div className="globe-limb" aria-hidden="true" style={{left:frame.cx-frame.radius,top:frame.cy-frame.radius,width:frame.radius*2,height:frame.radius*2}}/>}
        <GlobeSurface view={view} frame={frame} onReady={loaded} />
        <MapBoundaries view={view} frame={frame} />
        {view.zoom >= 6 && regionLabels.map(label => {
          const point = project(label.lon, label.lat, view, frame);
          if (!point.front || point.x < inset + 42 || point.x > width - 42 || point.y < 55 || point.y > height - 18) return null;
          const underCityLabel = Math.abs(point.x - selectedPoint.x) < 115
            && point.y > selectedPoint.y - 68 && point.y < selectedPoint.y - 20;
          if (underCityLabel || (point.x > width - 150 && point.y < 130)) return null;
          return <span key={label.name} className="region-label" data-water={label.name === 'Pacific Ocean' || label.name === 'Lake Michigan'} style={{left:point.x, top:point.y}}>{label.name}</span>;
        })}
        {pins.map((v) => {
          const p = project(v.coordinates[0], v.coordinates[1], view, frame);
          return (
            <button
              hidden={!p.front || p.x < 0 || p.x > width || p.y < 0 || p.y > height}
              type="button"
              key={v.id}
              className="atlas-pin"
              style={{ left: p.x, top: p.y }}
              aria-label={v.place + ', ' + v.city}
              title={v.place}
              aria-pressed={v.id === selected.id}
              onClick={() => {
                focusVisit(v.id);
                onOpen(v.id, true);
              }}
            >
              <span aria-hidden="true" className="atlas-location" />
              <svg viewBox="0 0 32 36" aria-hidden="true">
                <g strokeLinecap="round">
                  <path d="M8 30 17 5M11 30 25 7" stroke="#fff0d4" strokeWidth="5" />
                  <path d="M8 30 17 5M11 30 25 7" stroke="#923b28" strokeWidth="3" />
                  <path d="m16 8 1-3m6 5 2-3" stroke="#42251d" strokeWidth="3.5" />
                </g>
              </svg>
              {view.zoom >= 6 && selected.id === v.id && <span className="pin-name" aria-hidden="true">{v.city.split(', ').slice(-2).join(', ')}</span>}
            </button>
          );
        })}
        <div className="map-zoom" role="group" aria-label="Globe zoom">
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom in around selected bowl"
            disabled={view.zoom >= closestZoom}
            onClick={() =>
              change({
                lon: selected.coordinates[0],
                lat: selected.coordinates[1],
                zoom: Math.min(closestZoom, view.zoom * 1.5),
              })
            }
          >
            <Plus />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom out"
            disabled={view.zoom <= 0.5}
            onClick={() => change({ ...view, zoom: Math.max(0.5, view.zoom / 1.5) })}
          >
            <Minus />
          </Button>
        </div>
      </div>
      {streetMap && (
        <div className="street-map">
          <iframe
            title={selected.place + ' street map'}
            src={streetMap}
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      )}
      <div className="atlas-caption">
        {mapped.length > 1 ? (
          <label>
            Mapped bowl
            <select value={selected.id} onChange={(e) => focusVisit(e.target.value)}>
              {mapped.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.place} · {v.city}
                  {v.bowl ? ' · ' + v.bowl : ''}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <strong>{selected.place}</strong>
        )}
        <div className="place-details">
          <span>{selected.address ?? selected.city}</span>
          <RestaurantLinks visit={selected} />
        </div>
        <div className="map-actions">
          <Button
            variant="link"
            onClick={() => {
              if (!streetMap) focusVisit(selected.id);
              onOpen(selected.id);
            }}
          >
            View scorecard ↗
          </Button>
          {selected.streetMapUrl && (
            <Button variant="outline" aria-pressed={!!streetMap} onClick={() => {
              introDone.current = true;
              cancelIntro.current();
              setStreetMode(!streetMode);
            }}>
              {streetMap ? 'Back to globe' : 'Street map'}
            </Button>
          )}
          {!streetMap && <Button variant="link" onClick={() => change(usa)}>US view</Button>}
        </div>
      </div>
      {!streetMap && view.zoom >= 6 && nearby.length > 0 && (
        <nav className="nearby-shops" aria-label="Nearby shops">
          <strong>Within 100 miles</strong>
          {nearby.map(({pin, miles}) => (
            <Button key={pin.id} variant="link" onClick={() => { focusVisit(pin.id); onOpen(pin.id, true); }}>
              {pin.place} · {Math.round(miles)} mi
            </Button>
          ))}
        </nav>
      )}
    </section>
  );
}
