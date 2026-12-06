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
