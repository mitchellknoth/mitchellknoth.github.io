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
  const haversine = Math.sin((otherLat - lat) * radians / 2) ** 2
    + Math.cos(lat * radians) * Math.cos(otherLat * radians)
    * Math.sin(deltaLon * radians / 2) ** 2;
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
  const zoom = farthest ? 9 - 3 * farthest / 100 : closestZoom;
  return { lon: coordinates[0], lat: coordinates[1], zoom };
}
