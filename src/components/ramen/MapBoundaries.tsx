import { useEffect, useRef, useState } from 'react';
import { radians, type Coordinates, type GlobeFrame, type GlobeView } from './globe-view';

type Vertex = [number, number, number];
type Lines = Vertex[][];

// Natural Earth 1:50m Admin 0 land boundaries and Admin 1 state/province lines.
// Cache unit vectors so rotation only needs a change of basis per vertex.
function sphericalLines(lines: Coordinates[][]): Lines {
  return lines.map(line => line.map(([lon, lat]) => {
    const cos = Math.cos(lat * radians);
    return [cos * Math.cos(lon * radians), cos * Math.sin(lon * radians), Math.sin(lat * radians)];
  }));
}

export function MapBoundaries({ view, frame }: { view: GlobeView; frame: GlobeFrame }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [layers, setLayers] = useState<{ countries: Lines; states: Lines }>();
  const [roads, setRoads] = useState<Lines>();
  const localScale = view.zoom >= 12;
  useEffect(() => {
    if (!localScale || roads) return;
    const controller = new AbortController();
    // US Census TIGERweb primary and secondary roads around the logged restaurants.
    fetch('/maps/ramen-roads.json', { signal: controller.signal })
      .then(response => response.json())
      .then(data => setRoads(sphericalLines(data)))
      .catch(() => { /* Administrative boundaries are independent of local roads. */ });
    return () => controller.abort();
  }, [localScale, roads]);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/maps/ramen-boundaries.json', { signal: controller.signal })
      .then(response => response.json())
      .then(data => setLayers({ countries: sphericalLines(data.countries), states: sphericalLines(data.states) }))
      .catch(() => { /* The relief map and pins remain usable. */ });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext('2d');
    if (!layers || !node || !ctx || !frame.width || !frame.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(frame.width * dpr), height = Math.round(frame.height * dpr);
    if (node.width !== width || node.height !== height) {
      node.width = width;
      node.height = height;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, frame.width, frame.height);
    const cosLon = Math.cos(view.lon * radians), sinLon = Math.sin(view.lon * radians);
    const cosLat = Math.cos(view.lat * radians), sinLat = Math.sin(view.lat * radians);
    function draw(lines: Lines, color: string, weight: number) {
      const path = new Path2D();
      for (const line of lines) {
        let connected = false;
        for (const [x, y, z] of line) {
          const horizontal = x * cosLon + y * sinLon;
          if (horizontal * cosLat + z * sinLat <= 0) { connected = false; continue; }
          const px = frame.cx + frame.radius * (y * cosLon - x * sinLon);
          const py = frame.cy - frame.radius * (z * cosLat - horizontal * sinLat);
          if (connected) path.lineTo(px, py);
          else path.moveTo(px, py);
          connected = true;
        }
      }
      ctx!.strokeStyle = color;
      ctx!.lineWidth = weight;
      ctx!.stroke(path);
    }
    if (localScale && roads) draw(roads, '#735e4f80', 1);
    draw(layers.states, '#544836b8', 0.9);
    draw(layers.countries, '#443b2e', 1.4);
  }, [layers, roads, localScale, view, frame]);
  return <canvas className="map-boundaries" ref={canvas} aria-hidden="true" data-ready={!!layers} data-roads={!!roads && localScale} />;
}
