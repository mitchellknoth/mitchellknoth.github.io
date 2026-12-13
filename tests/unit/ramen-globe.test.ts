import { describe, expect, it } from 'vitest';
import {
  closestZoom,
  distanceMiles,
  locationView,
  placePins,
  project,
} from '../../src/components/ramen/globe-view';
import { visits } from '../../src/data/ramen';

const frame = { width: 600, height: 500, cx: 330, cy: 210, radius: 150 };
const view = { lon: 170, lat: 0, zoom: 1 };

describe('orthographic visit locations', () => {
  it('anchors the camera target at the globe center', () => {
    for (const [lon, lat] of [
      [-98, 38],
      [140, 36],
      [0, -89],
    ]) {
      const pin = project(lon, lat, { ...view, lon, lat }, frame);
      expect(pin.x).toBeCloseTo(frame.cx);
      expect(pin.y).toBeCloseTo(frame.cy);
      expect(pin.front).toBe(true);
    }
  });
  it('places a visit across the antimeridian at the same point in either longitude notation', () => {
    const pin = project(-170, 0, view, frame);
    expect(pin.front).toBe(true);
    expect(pin.x).toBeCloseTo(frame.cx + 150 * Math.sin((20 * Math.PI) / 180));
    expect(pin.x).toBeCloseTo(project(190, 0, view, frame).x);
  });
  it('places northern latitudes above the equator and hides the far hemisphere', () => {
    expect(project(170, 30, view, frame).y).toBeCloseTo(frame.cy - 75);
    expect(project(-10, 0, view, frame).front).toBe(false);
  });
});

it('frames distinct shops within 100 miles across the date line', () => {
  const milesPerDegree = distanceMiles([0, 0], [1, 0]);
  const viewAt = (miles: number) =>
    locationView(
      [179, 0],
      [
        [179, 0],
        [-181 + miles / milesPerDegree, 0],
      ],
    );
  expect(viewAt(99.99).zoom).toBeLessThan(closestZoom);
  expect(viewAt(100.01).zoom).toBe(closestZoom);
  expect(viewAt(0).zoom).toBe(closestZoom);
});

describe('globe targets', () => {
  const shops = visits
    .filter((v) => v.coordinates)
    .map((v) => ({ id: v.id, coordinates: v.coordinates! }))
    .filter(
      (v, i, all) => all.findIndex((other) => String(other.coordinates) === String(v.coordinates)) === i,
    );
  const usa = { lon: -98, lat: 38, zoom: 1.1 };

  for (const [width, height] of [
    [282, 304],
    [620, 500],
    [1280, 656],
  ]) {
    it(`keeps shop counts and geographic anchors when spreading targets at ${width}px`, () => {
      for (const shop of shops) {
        for (const camera of [
          usa,
          locationView(
            shop.coordinates,
            shops.map((v) => v.coordinates),
          ),
        ]) {
          const frame = {
            width,
            height,
            cx: width / 2,
            cy: height * 0.49,
            radius: Math.min(width, height) * 0.386 * camera.zoom,
          };
          const markers = placePins(shops, shop, camera, frame);
          const targets = [...markers.values()];
          expect(markers.has(shop.id)).toBe(true);
          if (camera === usa) {
            expect(targets.reduce((n, marker) => n + marker.count, 0)).toBe(shops.length);
          } else {
            for (const nearby of shops.filter((p) => distanceMiles(shop.coordinates, p.coordinates) <= 100)) {
              expect(markers.get(nearby.id)?.count, nearby.id).toBe(1);
            }
          }
          for (const [i, pin] of targets.entries()) {
            const point = project(...pin.shop.coordinates, camera, frame);
            expect(pin.x + pin.dx).toBeCloseTo(point.x);
            expect(pin.y + pin.dy).toBeCloseTo(point.y);
            for (const other of targets.slice(i + 1)) {
              const context = [shop.id, camera.zoom, pin.shop.id, other.shop.id].join(' / ');
              expect(Math.hypot(pin.x - other.x, pin.y - other.y), context).toBeGreaterThanOrEqual(43.99);
            }
          }
        }
      }
    });
  }
});
