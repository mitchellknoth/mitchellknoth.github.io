import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { GlobeView } from './globe-view';

export const usa: GlobeView = { lon: -98, lat: 38, zoom: 1.1 };
const departure: GlobeView = { lon: -148, lat: 15, zoom: 0.84 };

// A direct manipulation takes over from the last rendered pose. All three layers
// (relief, boundaries and HTML targets) consume that same pose throughout the move.
export function useGlobeCamera(atlas: RefObject<HTMLElement | null>, ready: boolean) {
  const [view, setView] = useState(departure);
  const [moving, setMoving] = useState(false);
  const camera = useRef(departure);
  const target = useRef<GlobeView | undefined>(undefined);
  const visible = useRef(false);
  const frame = useRef(0);

  const change = useCallback((to: GlobeView, duration = 0) => {
    cancelAnimationFrame(frame.current);
    const from = camera.current;
    target.current = to;
    const dx = ((to.lon - from.lon + 540) % 360) - 180;
    const dy = to.lat - from.lat;
    const degrees = Math.hypot(dx, dy);
    const update = (next: GlobeView) => {
      camera.current = next;
      setView(next);
    };
    if (
      !duration ||
      !visible.current ||
      document.hidden ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (degrees < 0.001 && Math.abs(to.zoom - from.zoom) < 0.001)
    ) {
      setMoving(false);
      update(to);
      return;
    }

    setMoving(true);
    const start = performance.now();
    // Pull back between distant regions. Exponential zoom covers the same fraction
    // of the frame per step at the continental and city scales.
    const pullback = Math.min(3, (degrees * (Math.min(from.zoom, to.zoom) - 1)) / 90);
    function tick(now: number) {
      const t = Math.max(0, (now - start) / duration);
      if (t >= 1) {
        setMoving(false);
        update(to);
        return;
      }
      const p = t * t * (3 - 2 * t);
      update({
        lon: from.lon + dx * p,
        lat: from.lat + dy * p,
        zoom: (from.zoom * (to.zoom / from.zoom) ** p) / (1 + Math.max(0, pullback) * 4 * p * (1 - p)),
      });
      frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    if (!ready || !atlas.current) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    function sync() {
      if (visible.current && !document.hidden && !target.current) change(usa, 1050);
      else if (
        (!visible.current || document.hidden || motion.matches) &&
        target.current &&
        camera.current !== target.current
      )
        change(target.current);
    }
    const observer = new IntersectionObserver((entries) => {
      visible.current = entries.at(-1)!.isIntersecting;
      sync();
    });
    observer.observe(atlas.current);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', sync);
    return () => {
      cancelAnimationFrame(frame.current);
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      motion.removeEventListener('change', sync);
    };
  }, [atlas, change, ready]);
  return { view, moving, change };
}
