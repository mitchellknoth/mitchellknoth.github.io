import { createRenderer } from './renderer';

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function spring() {
  let value = 0, velocity = 0;
  return {
    get value() { return value; },
    step(target: number, dt: number, immediate: boolean) {
      velocity += (100 * (target - value) - 10 * velocity) * dt;
      value += velocity * dt;
      if (immediate || (Math.abs(target - value) < .0005 && Math.abs(velocity) < .001)) {
        value = target;
        velocity = 0;
      }
      return target !== value;
    },
  };
}

export async function mountStage(host: HTMLElement, signal: AbortSignal) {
  const canvas = document.createElement('canvas');
  const gpu = await createRenderer(canvas, signal);
  if (!gpu) return;
  if (signal.aborted) return gpu.dispose();
  const renderer = gpu;
  const toggle = host.querySelector<HTMLButtonElement>('[data-start]')!;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const aim = { x: 0, y: 0, yaw: 0, smile: 0, reveal: 0 };
  const yaw = spring(), pitch = spring(), smile = spring();
  let aspect = 1.2, last = 0, frame = 0, timer = 0, blink = 0, reveal = 0;
  let visible = false, ready = false, drag: { x: number; yaw: number } | null = null;

  // The browser supplies a reversible clock for the camera move. Nothing else on the page scales.
  const dolly = new Animation(new KeyframeEffect(null, [], {
    duration: 500, fill: 'both', easing: 'cubic-bezier(0.55, 0, 0.25, 1)',
  }), document.timeline);
  dolly.currentTime = 0;
  const opened = () => host.hasAttribute('data-open');
  const listeners = new AbortController();
  const opts = { signal: listeners.signal };
  function draw(now: number) {
    frame = 0;
    if (!ready || !visible || signal.aborted || document.hidden) return;
    const dt = clamp((now - last) / 1000, 0, .033);
    last = now;
    const zoom = dolly.effect!.getComputedTiming().progress ?? 0;
    // At full zoom the case rotation and face are invisible. Settle their springs
    // now so we don't keep submitting identical frames behind the HTML desktop.
    const instant = reduced.matches || zoom === 1;
    const turning = yaw.step(aim.yaw + aim.x * .088, dt, instant || !!drag);
    const lifting = pitch.step(-aim.y * .055, dt, instant);
    const happy = smile.step(aim.smile, dt, instant);
    reveal += instant ? aim.reveal - reveal : clamp(aim.reveal - reveal, -dt * 6, dt * 6);
    renderer.draw(aspect, .419 + yaw.value, .367 + pitch.value, zoom, aim.x, aim.y, blink, clamp(smile.value, 0, 1), reveal);
    // The HTML shortcuts and the handwritten cue should never float in front of a moving case.
    const view = zoom >= .98 ? 'screen' : zoom <= .08 ? 'desk' : 'moving';
    if (host.dataset.view !== view) host.dataset.view = view;
    if (!host.dataset.scene) host.dataset.scene = 'live';
    const moving = turning || lifting || happy || reveal !== aim.reveal || dolly.playState === 'running' || dolly.pending;
    if (moving) requestDraw();
  }
  function requestDraw() {
    if (!frame && ready && visible && !document.hidden && !signal.aborted) frame = requestAnimationFrame(draw);
  }
  function blinkOnce() {
    // Only two distinct frames are needed to blink a pair of six-pixel eyes.
    if (aim.reveal || aim.smile || document.activeElement?.matches('input,textarea,[contenteditable="true"]')) {
      timer = window.setTimeout(blinkOnce, 4500);
      return;
    }
    blink = 1;
    requestDraw();
    timer = window.setTimeout(sync, 115);
  }
  function sync() {
    clearTimeout(timer);
    blink = 0;
    if (!visible || document.hidden) aim.reveal = reveal = 0;
    if (!reduced.matches && !opened() && visible && !document.hidden && ready) timer = window.setTimeout(blinkOnce, 4500);
    if (reduced.matches) {
      aim.x = aim.y = aim.yaw = aim.smile = 0;
      dolly.pause();
      dolly.currentTime = opened() ? 500 : 0;
    }
    requestDraw();
  }
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    aspect = w / h;
    const ratio = Math.min(devicePixelRatio, 2, 1460 / w);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    requestDraw();
  }
  function point(event: PointerEvent) {
    if (opened() || reduced.matches || !visible) return;
    if (drag) {
      aim.yaw = clamp(drag.yaw - (event.clientX - drag.x) / host.clientWidth * 3.5, -1.57, 1.1);
    } else if (fine.matches && event.pointerType === 'mouse' && aim.reveal === 0) {
      const bounds = host.getBoundingClientRect();
      aim.x = clamp((event.clientX - bounds.left) / bounds.width * 2 - 1, -1, 1);
      aim.y = clamp((event.clientY - bounds.top) / bounds.height * 2 - 1, -1, 1);
    } else return;
    requestDraw();
  }
  function preview(path?: SVGPathElement) {
    if (opened() || !visible || !ready) return;
    if (path) renderer.preview(path);
    aim.reveal = path ? 1 : 0;
    requestDraw();
  }
  function release() {
    if (!drag) return;
    drag = null;
    aim.yaw = 0;
    requestDraw();
  }
  const observer = new ResizeObserver(resize);
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) release();
    sync();
  });
  function onViewChange(event: Event) {
    const jump = reduced.matches || (event as CustomEvent<boolean>).detail;
    if (jump) {
      dolly.pause();
      dolly.currentTime = opened() ? 500 : 0;
    } else {
      dolly.playbackRate = opened() ? 1 : -1;
      dolly.play();
    }
    aim.x = aim.y = aim.smile = aim.yaw = 0;
    aim.reveal = reveal = 0;
    sync();
  }
  function dispose() {
    ready = false;
    listeners.abort();
    signal.removeEventListener('abort', dispose);
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    dolly.cancel();
    observer.disconnect();
    viewport.disconnect();
    renderer.dispose();
    canvas.remove();
    delete host.dataset.scene;
    delete host.dataset.view;
  }
  try {
    signal.addEventListener('abort', dispose, { once: true });
    canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);
    host.addEventListener('desk:view', onViewChange, opts);
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      ready = false;
      clearTimeout(timer);
      delete host.dataset.scene;
    }, opts);
    canvas.addEventListener('webglcontextrestored', () => {
      dispose();
      void mountStage(host, signal).catch(() => { /* The static frame is still available. */ });
    }, opts);
    document.addEventListener('visibilitychange', sync, opts);
    reduced.addEventListener('change', sync, opts);
    window.addEventListener('pointermove', point, { passive: true, ...opts });
    toggle.addEventListener('pointerdown', event => {
      if (reduced.matches || event.button !== 0 || !event.isPrimary) return;
      drag = { x: event.clientX, yaw: yaw.value - aim.x * .088 };
    }, opts);
    toggle.addEventListener('lostpointercapture', release, opts);
    toggle.addEventListener('pointerenter', () => { if (fine.matches && !reduced.matches) aim.smile = 1; requestDraw(); }, opts);
    toggle.addEventListener('pointerleave', () => { aim.smile = 0; requestDraw(); }, opts);
    for (const link of document.querySelectorAll<HTMLElement>('[data-preview]')) {
      const path = host.querySelector<SVGPathElement>(`[data-pixel="${link.dataset.preview}"] path`);
      if (!path) continue;
      link.addEventListener('pointerenter', () => { if (fine.matches) preview(path); }, opts);
      link.addEventListener('pointerleave', () => preview(), opts);
      link.addEventListener('focus', () => { if (link.matches(':focus-visible')) preview(path); }, opts);
      link.addEventListener('blur', () => preview(), opts);
    }
    if (opened()) dolly.currentTime = 500;
    observer.observe(host);
    viewport.observe(host);
    ready = true;
    resize();
  } catch {
    dispose();
  }
}
