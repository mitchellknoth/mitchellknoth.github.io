import { makeBowl, type Ingredient } from './bowl-model';
import { createStage } from './three-stage';

type Model = Awaited<ReturnType<typeof makeBowl>>;
type Stage = ReturnType<typeof createStage>;

// Frame both ends of the move in the same coordinate system. The poster exporter calls this too.
export function drawBowl(
  stage: Stage,
  model: Model,
  aspect: number,
  open: number,
  time = 0,
  yaw = 0,
  pitch = 0,
  highlights?: Record<Ingredient, number>,
) {
  const { camera, scene, renderer } = stage;
  const angle = 0.51 - 0.13 * open + pitch * (1 - open);
  const middle = 1.46 + 0.94 * open;
  const half = (5.05 + 2.45 * open) / 2;
  camera.left = -half;
  camera.right = half;
  camera.top = middle + half / aspect;
  camera.bottom = middle - half / aspect;
  camera.position.set(0, 8 * Math.sin(angle), 8 * Math.cos(angle));
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  model.pose(time, yaw, open, highlights);
  renderer.render(scene, camera);
}

const tau = Math.PI * 2;
const duration = 700;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export async function mountBowl(host: HTMLElement, turn: HTMLButtonElement, signal: AbortSignal) {
  signal.throwIfAborted();
  const stage = createStage(host);
  let model: Model;
  try {
    model = await makeBowl(signal);
  } catch (err) {
    stage.dispose();
    throw err;
  }
  const { scene, renderer } = stage;
  scene.add(model.group, model.floor);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const opts = { signal };
  // The poster is interactive while the mesh loads. Start in its current pose.
  let open = turn.getAttribute('aria-expanded') === 'true';
  let visible = false,
    prominent = false,
    paused = false,
    lost = false;
  let drag: { id: number; start: number; yaw: number } | undefined;
  let yaw = 0,
    spin = 0,
    pitch = 0,
    tilt = 0,
    velocity = 0,
    moved = false;
  let time = 0,
    last = 0,
    frame = 0,
    aspect = 1;
  const highlights: Record<Ingredient, number> = { Noodles: 0, Meat: 0, Egg: 0, Toppings: 0, Broth: 0 };
  const keys = Object.keys(highlights) as Ingredient[];
  let ingredient: Ingredient | undefined;
  // Reversing the same playhead mid-flight avoids jumping back to an end pose.
  const flight = new Animation(
    new KeyframeEffect(null, [], {
      duration,
      fill: 'both',
      easing: 'cubic-bezier(0.77, 0, 0.175, 1)',
    }),
    document.timeline,
  );
  flight.currentTime = open ? duration : 0;

  function request() {
    if (!frame && visible && !lost && !document.hidden && !signal.aborted)
      frame = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    frame = 0;
    if (lost || !visible || document.hidden) return;
    const still = motion.matches || paused || !prominent;
    const moving = flight.playState === 'running' || flight.pending;
    // Render at the display rate for gestures. The slow noodle lift only needs 30 fps.
    if (
      !moving &&
      !open &&
      !still &&
      !drag &&
      now - last < 32 &&
      Math.abs(velocity) < 0.01 &&
      Math.abs(yaw - spin) + Math.abs(tilt - pitch) < 0.001
    )
      return request();
    const dt = last ? clamp((now - last) / 1000, 0, 0.05) : 0;
    last = now;
    const progress = flight.effect?.getComputedTiming().progress ?? Number(open);
    if (!still && !open) time += dt;
    if (!drag && !open && !still) {
      spin += velocity * dt;
      velocity *= Math.exp(-5 * dt);
    }
    const ease = still || drag ? 1 : 1 - Math.exp(-15 * dt);
    yaw += (spin - yaw) * ease;
    pitch += (tilt - pitch) * ease;
    let settling = false;
    for (const part of keys) {
      const target = Number(!still && part === ingredient);
      highlights[part] += (target - highlights[part]) * ease;
      if (Math.abs(target - highlights[part]) > 0.001) settling = true;
    }
    drawBowl(stage, model, aspect, progress, time, yaw, pitch, highlights);
    if (host.dataset.ready !== 'live') host.dataset.ready = 'live';
    if ((!still && (!open || settling)) || moving) request();
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = last = 0;
    if (motion.matches || paused) {
      tilt = velocity = 0;
      flight.pause();
      flight.currentTime = open ? duration : 0;
    }
    request();
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    aspect = w / h;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, 1500 / w));
    renderer.setSize(w, h, false);
    request();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(host);
  // A strip of the bowl can remain above the globe. Let the map have the GPU
  // while retaining on-demand draws for gestures on the visible part of the bowl.
  const viewport = new IntersectionObserver(
    (entries) => {
      // Rapid scrolls can deliver several crossings for this one element together.
      const entry = entries.at(-1)!;
      visible = entry.isIntersecting;
      prominent = entry.intersectionRatio >= 0.5;
      if (!prominent) velocity = 0;
      host.toggleAttribute('data-resting', !prominent);
      sync();
    },
    { threshold: [0, 0.5] },
  );
  viewport.observe(host);
  document.addEventListener('visibilitychange', sync, opts);
  motion.addEventListener('change', sync, opts);

  let previous = 0;
  turn.addEventListener(
    'pointerdown',
    (e) => {
      if (open || !e.isPrimary || e.button !== 0) return;
      moved = false;
      velocity = 0;
      previous = e.timeStamp;
      drag = { id: e.pointerId, start: e.clientX, yaw };
      turn.setPointerCapture(e.pointerId);
    },
    opts,
  );
  turn.addEventListener(
    'pointermove',
    (e) => {
      if (drag && e.pointerId === drag.id) {
        const dx = e.clientX - drag.start;
        if (!moved && Math.abs(dx) < 5) return;
        if (!moved) host.setAttribute('data-turned', '');
        moved = true;
        const next = drag.yaw + (dx * tau) / host.clientWidth;
        velocity = clamp(((next - spin) * 1000) / Math.max(8, e.timeStamp - previous), -5, 5);
        spin = next;
        previous = e.timeStamp;
      } else if (!open && !paused && !motion.matches && fine.matches && e.pointerType === 'mouse') {
        const rect = host.getBoundingClientRect();
        tilt = (0.5 - (e.clientY - rect.top) / rect.height) * 0.24;
      } else return;
      request();
    },
    opts,
  );
  turn.addEventListener(
    'lostpointercapture',
    (e) => {
      drag = undefined;
      if (e.timeStamp - previous > 90) velocity = 0;
      request();
    },
    opts,
  );
  turn.addEventListener(
    'pointerleave',
    () => {
      tilt = 0;
      request();
    },
    opts,
  );
  turn.addEventListener(
    'click',
    (e) => {
      if (moved && e.detail > 0) {
        e.stopPropagation();
        moved = false;
      }
    },
    { ...opts, capture: true },
  );
  turn.addEventListener(
    'keydown',
    (e) => {
      if (open || !['ArrowRight', 'ArrowLeft', 'Home'].includes(e.key)) return;
      e.preventDefault();
      velocity = 0;
      yaw = spin = e.key === 'Home' ? 0 : yaw + ((e.key === 'ArrowRight' ? 1 : -1) * tau) / 12;
      host.toggleAttribute('data-turned', e.key !== 'Home');
      request();
    },
    opts,
  );
  renderer.domElement.addEventListener(
    'webglcontextlost',
    () => {
      lost = true;
      host.dataset.ready = 'frames';
      sync();
    },
    opts,
  );
  renderer.domElement.addEventListener(
    'webglcontextrestored',
    () => {
      lost = false;
      sync();
    },
    opts,
  );
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame);
      flight.cancel();
      resizeObserver.disconnect();
      viewport.disconnect();
      model.dispose();
      stage.dispose();
    },
    { once: true },
  );
  resize();
  return (expanded: boolean, stopped: boolean, hovered?: Ingredient) => {
    paused = stopped;
    if (expanded !== open) {
      open = expanded;
      velocity = tilt = 0;
      if (open) {
        spin = yaw = yaw - Math.round(yaw / tau) * tau;
      } else if (flight.currentTime === duration) {
        spin = yaw = 0;
        host.removeAttribute('data-turned');
      }
      flight.playbackRate = open ? 1 : -1;
      flight.play();
    }
    ingredient = hovered;
    sync();
  };
}
