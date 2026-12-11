import { describe, expect, it } from 'vitest';
import { closestZoom, distanceMiles, locationView, project } from '../../src/components/ramen/globe-view';

const frame = { width: 600, height: 500, cx: 330, cy: 210, radius: 150 };
const view = { lon: 170, lat: 0, zoom: 1 };

describe('orthographic visit locations', () => {
  it('anchors the camera target at the globe center', () => {
    for (const [lon,lat] of [[-98,38],[140,36],[0,-89]]) {
      const pin = project(lon,lat,{...view,lon,lat},frame);
      expect(pin.x).toBeCloseTo(frame.cx);
      expect(pin.y).toBeCloseTo(frame.cy);
      expect(pin.front).toBe(true);
    }
  });
  it('places a visit across the antimeridian at the same point in either longitude notation', () => {
    const pin = project(-170, 0, view, frame);
    expect(pin.front).toBe(true);
    expect(pin.x).toBeCloseTo(frame.cx + 150*Math.sin(20*Math.PI/180));
    expect(pin.x).toBeCloseTo(project(190,0,view,frame).x);
  });
  it('places northern latitudes above the equator and hides the far hemisphere', () => {
    expect(project(170, 30, view, frame).y).toBeCloseTo(frame.cy - 75);
    expect(project(-10, 0, view, frame).front).toBe(false);
  });
});

it('frames distinct shops within 100 miles across the date line', () => {
  const milesPerDegree = distanceMiles([0, 0], [1, 0]);
  const viewAt = (miles: number) => locationView([179, 0], [[179, 0], [-181 + miles / milesPerDegree, 0]]);
  expect(viewAt(99.99).zoom).toBeLessThan(closestZoom);
  expect(viewAt(100.01).zoom).toBe(closestZoom);
  expect(viewAt(0).zoom).toBe(closestZoom);
});
