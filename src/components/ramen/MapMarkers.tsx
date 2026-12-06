import { useEffect, useRef } from 'react';
import type { mountGlobe } from './map-scene';

import type { GlobeFrame, GlobeView } from './globe-view';

export function GlobeSurface({
  view,
  frame,
  onReady,
}: {
  view: GlobeView;
  frame: GlobeFrame;
  onReady: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const renderer = useRef<Awaited<ReturnType<typeof mountGlobe>> | null>(null);
  const latest = useRef({ view, frame });
  useEffect(() => {
    latest.current = { view, frame };
    renderer.current?.draw(view, frame);
  }, [view, frame]);
  useEffect(() => {
    let live = true;
    const node = host.current!;
    import('./map-scene')
      .then(async ({ mountGlobe }) => {
        if (!live) return;
        const globe = await mountGlobe(node);
        if (!live) {
          globe.dispose();
          return;
        }
        renderer.current = globe;
        globe.draw(latest.current.view, latest.current.frame);
        onReady();
      })
      .catch(() => {
        /* The place selector and scorecards remain available. */
      });
    return () => {
      live = false;
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, [onReady]);
  return <div className="map-models" ref={host} aria-hidden="true" />;
}
