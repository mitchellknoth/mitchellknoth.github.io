import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, Minus } from 'lucide-react';
import type { RamenVisit } from '../../data/ramen';
import { Button } from '../ui/button';
import { GlobeSurface } from './MapMarkers';
import { MapBoundaries } from './MapBoundaries';
import { RestaurantLinks } from './RestaurantLinks';
import { useGlobeCamera, usa } from './useGlobeCamera';
import { useFirstView } from './useFirstView';
import { regionLabels } from './region-labels';
import { closestZoom, distanceMiles, locationView, placePins, project, type GlobeView } from './globe-view';

interface Props {
  visits: RamenVisit[];
  selection?: { id: string };
  onSelect: (id: string) => void;
  onOpen: (id: string, keepMapVisible?: boolean) => void;
}

export function BowlMap({ visits, selection, onSelect, onOpen }: Props) {
  const selectedId = selection?.id;
  const mapped = useMemo(
    () => visits.filter((v): v is RamenVisit & { coordinates: [number, number] } => !!v.coordinates),
    [visits],
  );
  const selected = mapped.find((v) => v.id === selectedId) ?? mapped[0];
  // The options don't move with the camera. Even a very long log should only
  // build them once while dragging the globe.
  const options = useMemo(
    () =>
      mapped.map((v) => (
        <option key={v.id} value={v.id}>
          {v.place} · {v.city}
          {v.bowl ? ' · ' + v.bowl : ''}
        </option>
      )),
    [mapped],
  );
  const pins = useMemo(() => {
    const places = new Map<string, (typeof mapped)[number]>();
    for (const visit of mapped) {
      const key = visit.coordinates.join(',');
      if (!places.has(key) || visit.id === selectedId) places.set(key, visit);
    }
    return [...places.values()];
  }, [mapped, selectedId]);
  const locations = useMemo(() => pins.map((pin) => pin.coordinates), [pins]);
  const [streetMode, setStreetMode] = useState(false);
  const nearby = useMemo(
    () =>
      selected
        ? pins
            .filter(
              (pin) =>
                pin.coordinates[0] !== selected.coordinates[0] ||
                pin.coordinates[1] !== selected.coordinates[1],
            )
            .map((pin) => ({ pin, miles: distanceMiles(selected.coordinates, pin.coordinates) }))
            .filter(({ miles }) => miles <= 100)
            .sort((a, b) => a.miles - b.miles)
        : [],
    [pins, selected],
  );
  const [ready, setReady] = useState(false);
  const loaded = useCallback(() => setReady(true), []);
  const [size, setSize] = useState({ width: 800, height: 520 });
  const [measured, measure] = useState(false);
  const atlas = useRef<HTMLDivElement>(null);
  const seen = useFirstView(atlas);
  const { view, change, moving } = useGlobeCamera(atlas, ready);
  const drag = useRef<{ x: number; y: number; view: GlobeView } | null>(null);
  useEffect(() => {
    const node = atlas.current;
    if (!node) return;
    const ro = new ResizeObserver(([e]) => {
      if (!e.contentRect.width || !e.contentRect.height) return;
      setSize({
        width: e.contentRect.width,
        height: e.contentRect.height,
      });
      measure(true);
    });
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  // Selecting a restaurant again also recenters it after a manual spin.
  useEffect(() => {
    if (selection && selected) change(locationView(selected.coordinates, locations), 580);
  }, [selection, selected, locations, change]);
  // Both the relief and the boundaries redraw on frame changes. Opening a
  // scorecard or reporting the first globe paint needn't repaint either layer.
  const { width, height } = size;
  const frame = useMemo(
    () => ({
      width,
      height,
      cx: width / 2,
      cy: height * 0.49,
      radius: Math.min(width, height) * 0.386 * view.zoom,
    }),
    [width, height, view.zoom],
  );
  if (!selected) return null;
  const streetMap = streetMode ? selected.streetMapUrl : undefined;
  const markers = placePins(pins, selected, view, frame);
  const selectedPoint = markers.get(selected.id);
  const labels: { x: number; y: number; half: number }[] = [];
  const rotate = (lon: number, lat: number) =>
    change({
      ...view,
      lon: ((((lon + 540) % 360) + 360) % 360) - 180,
      lat: Math.max(-85, Math.min(85, lat)),
    });
  return (
    <section
      className="bowl-map"
      aria-label={streetMap ? 'Street map' : 'Bowl globe'}
      data-street={!!streetMap}
    >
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
        aria-busy={moving}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as Element).closest('button')) return;
          change(view);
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
        {view.zoom < 4 && (
          <div
            className="globe-limb"
            aria-hidden="true"
            style={{
              left: frame.cx - frame.radius,
              top: frame.cy - frame.radius,
              width: frame.radius * 2,
              height: frame.radius * 2,
            }}
          />
        )}
        {seen && <GlobeSurface view={view} frame={frame} onReady={loaded} />}
        <MapBoundaries view={view} frame={frame} />
        {view.zoom >= 6 &&
          regionLabels.map((label) => {
            const point = project(label.lon, label.lat, view, frame);
            if (!point.front || point.x < 42 || point.x > width - 42 || point.y < 55 || point.y > height - 18)
              return null;
            const underCityLabel =
              selectedPoint &&
              Math.abs(point.x - selectedPoint.x) < 115 &&
              point.y > selectedPoint.y - 68 &&
              point.y < selectedPoint.y - 20;
            if (underCityLabel || (point.x > width - 210 && point.y < 90)) return null;
            const half = label.name.length * (width < 420 ? 3.2 : 4);
            if (
              labels.some((p) => Math.abs(p.y - point.y) < 21 && Math.abs(point.x - p.x) < p.half + half + 7)
            )
              return null;
            if (
              [...markers.values()].some(
                (pin) => Math.abs(point.x - pin.x) < half + 9 && Math.abs(pin.y - point.y) < 15,
              )
            )
              return null;
            labels.push({ ...point, half });
            return (
              <span
                key={label.name}
                className="region-label"
                data-water={label.name === 'Pacific Ocean' || label.name === 'Lake Michigan'}
                style={{ left: point.x, top: point.y }}
              >
                {label.name}
              </span>
            );
          })}
        {measured &&
          pins.map((v) => {
            const p = markers.get(v.id);
            const count = p?.count ?? 0;
            const area = count > 1 ? count + ' shops within 100 miles of ' : '1 shop, ';
            return (
              <Fragment key={v.id}>
                <Button
                  variant="ghost"
                  size="icon"
                  hidden={!p}
                  className="atlas-pin"
                  style={{ left: p?.x, top: p?.y }}
                  aria-label={area + v.place + ', ' + v.city}
                  aria-pressed={v.id === selected.id}
                  onClick={(event) => onOpen(v.id, event.detail > 0)}
                >
                  {p && (p.dx !== 0 || p.dy !== 0) && (
                    <span
                      aria-hidden="true"
                      className="pin-line"
                      style={{
                        width: Math.hypot(p.dx, p.dy),
                        transform: 'rotate(' + Math.atan2(p.dy, p.dx) + 'rad)',
                      }}
                    />
                  )}
                  <span aria-hidden="true" className="atlas-location">
                    {p && (p.count > 1 || p.dx || p.dy) ? p.count : null}
                  </span>
                  {view.zoom >= 6 && selected.id === v.id && (
                    <span className="pin-name" aria-hidden="true">
                      {v.city.split(', ').slice(-2).join(', ')}
                    </span>
                  )}
                </Button>
                <span aria-hidden="true" className="pin-tip">
                  {count > 1 ? count + ' shops near ' + v.city.split(', ').slice(-2).join(', ') : v.place}
                </span>
              </Fragment>
            );
          })}
        {view.zoom < 6 && (
          <span className="pin-key" aria-hidden="true">
            Numbers show shop counts
          </span>
        )}
        <div className="map-zoom" role="group" aria-label="Globe zoom">
          <Button variant="outline" onClick={() => change(usa, 520)}>
            US view
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom in around selected bowl"
            disabled={view.zoom >= closestZoom}
            onClick={() =>
              change(
                {
                  lon: selected.coordinates[0],
                  lat: selected.coordinates[1],
                  zoom: Math.min(closestZoom, view.zoom * 1.5),
                },
                250,
              )
            }
          >
            <Plus />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom out"
            disabled={view.zoom <= 0.5}
            onClick={() => change({ ...view, zoom: Math.max(0.5, view.zoom / 1.5) }, 250)}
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
            <strong>
              {selected.place} <ChevronDown aria-hidden="true" size={16} />
            </strong>
            <select aria-label="Mapped bowl" value={selected.id} onChange={(e) => onSelect(e.target.value)}>
              {options}
            </select>
          </label>
        ) : (
          <strong>{selected.place}</strong>
        )}
        <div className="place-details">
          {selected.bowl && <span>{selected.bowl}</span>}
          <span>{selected.address ?? selected.city}</span>
          <RestaurantLinks visit={selected} />
        </div>
        <div className="map-actions">
          <Button variant="link" onClick={() => onOpen(selected.id)}>
            View scorecard
          </Button>
          {selected.streetMapUrl && (
            <Button
              variant="outline"
              aria-pressed={!!streetMap}
              onClick={() => {
                change(view);
                setStreetMode(!streetMode);
              }}
            >
              {streetMap ? 'Back to globe' : 'Street map'}
            </Button>
          )}
        </div>
      </div>
      {!streetMap && view.zoom >= 6 && nearby.length > 0 && (
        <nav className="nearby-shops" aria-label="Nearby shops">
          <strong>Within 100 miles</strong>
          {nearby.map(({ pin, miles }) => (
            <Button key={pin.id} variant="link" onClick={(event) => onOpen(pin.id, event.detail > 0)}>
              {pin.place} · {Math.round(miles)} mi
            </Button>
          ))}
        </nav>
      )}
    </section>
  );
}
