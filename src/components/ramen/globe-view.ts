export interface GlobeView {
  lon: number;
  lat: number;
  zoom: number;
}
export interface GlobeFrame {
  width: number;
  height: number;
  cx: number;
  cy: number;
  radius: number;
}
export const radians = Math.PI / 180;

// The renderer and HTML pin targets use the same orthographic camera.
export function project(lon: number, lat: number, view: GlobeView, frame: GlobeFrame) {
  const delta = (lon - view.lon) * radians,
    phi = lat * radians,
    tilt = view.lat * radians;
  const horizontal = Math.cos(phi) * Math.cos(delta);
  return {
    x: frame.cx + frame.radius * Math.cos(phi) * Math.sin(delta),
    y: frame.cy - frame.radius * (Math.sin(phi) * Math.cos(tilt) - horizontal * Math.sin(tilt)),
    front: Math.sin(phi) * Math.sin(tilt) + horizontal * Math.cos(tilt) > 0,
  };
}

export type Coordinates = [longitude: number, latitude: number];
const earthRadiusMiles = 3958.8;
// Keep the globe within the useful geographic resolution of its relief texture.
export const closestZoom = 11;

export function distanceMiles([lon, lat]: Coordinates, [otherLon, otherLat]: Coordinates) {
  const deltaLon = ((otherLon - lon + 540) % 360) - 180;
  const haversine =
    Math.sin(((otherLat - lat) * radians) / 2) ** 2 +
    Math.cos(lat * radians) * Math.cos(otherLat * radians) * Math.sin((deltaLon * radians) / 2) ** 2;
  return 2 * earthRadiusMiles * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export function locationView(coordinates: Coordinates, locations: Coordinates[]): GlobeView {
  let farthest = 0;
  for (const location of locations) {
    if (location[0] === coordinates[0] && location[1] === coordinates[1]) continue;
    const miles = distanceMiles(coordinates, location);
    if (miles <= 100) farthest = Math.max(farthest, miles);
  }
  // Give isolated shops a regional close-up. Wider clusters retain more surrounding states.
  const zoom = farthest ? 9 - (3 * farthest) / 100 : closestZoom;
  return { lon: coordinates[0], lat: coordinates[1], zoom };
}

type Shop = { id: string; coordinates: Coordinates };

// The US view groups shops using the same distance as the nearby menu. At regional
// scale, open the selected group and keep the other groups available to explore.
export function placePins(shops: Shop[], selected: Shop, view: GlobeView, frame: GlobeFrame) {
  const regional = view.zoom >= 6;
  const pins = new Map<string, { x: number; y: number; dx: number; dy: number; count: number; shop: Shop }>();
  for (const shop of [selected, ...shops.filter((p) => p.id !== selected.id)]) {
    const { x, y, front } = project(...shop.coordinates, view, frame);
    if (!front || x < 0 || y < 0 || x > frame.width || y > frame.height) continue;
    if (!regional || distanceMiles(selected.coordinates, shop.coordinates) > 100) {
      const group = [...pins.values()].find(
        (p) => distanceMiles(shop.coordinates, p.shop.coordinates) <= 100,
      );
      if (group) {
        group.count++;
        continue;
      }
    }
    pins.set(shop.id, { x, y, dx: 0, dy: 0, count: 1, shop });
  }

  // Aim each crowded marker away from its neighbors. Its stem ends at the exact
  // projected location. Keep the selected city and the zoom controls unobstructed.
  const markers = [...pins.values()];
  const city = regional && pins.get(selected.id);
  for (const [index, pin] of markers.entries()) {
    if (pin === city) continue;
    let vx = 0,
      vy = 0;
    for (const p of markers) {
      if (pin === p) continue;
      const dx = pin.x - p.x - p.dx,
        dy = pin.y - p.y - p.dy;
      const square = dx * dx + dy * dy;
      if (square < 44 * 44) {
        vx += dx / (square + 1);
        vy += dy / (square + 1);
      }
    }
    const direction = Math.atan2(vy, vx);
    const { x, y } = pin;
    // Search sixteen angles on each of three concentric rings. The last ring
    // leaves space for both the city label and the Iowa group on a narrow phone.
    for (let i = vx || vy ? 1 : 0; i <= 48; i++) {
      const angle = direction + (Math.floor(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 8;
      const step = i ? 20 + 23 * Math.ceil(i / 16) : 0;
      const left = x + step * Math.cos(angle),
        top = y + step * Math.sin(angle);
      if (left < 22 || left > frame.width - 22 || top < 22 || top > frame.height - 22) continue;
      if (top < 78 && left > frame.width - 212) continue;
      if (city && Math.abs(left - city.x) < 110 && Math.abs(top - city.y + 42) < 28) continue;
      if (markers.some((p, j) => j !== index && Math.hypot(p.x - left, p.y - top) < (j < index ? 44 : 23)))
        continue;
      Object.assign(pin, { x: left, y: top, dx: x - left, dy: y - top });
      break;
    }
  }
  return pins;
}
