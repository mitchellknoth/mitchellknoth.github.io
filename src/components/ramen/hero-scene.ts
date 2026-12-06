import { makeBowl } from './bowl-model';
import { createStage } from './three-stage';

export function mountBowl(host: HTMLElement) {
  let stage: ReturnType<typeof createStage> | undefined;
  try {
    stage = createStage(host);
  } catch {
    /* Use frames rendered from this same model. */
  }
  const bowl = stage ? makeBowl() : undefined;
  if (stage && bowl) {
    stage.scene.add(bowl.group);
    stage.camera.position.set(0, 3.3, 6);
    stage.camera.lookAt(0.16, 0.64, 0);
  }
  let yaw = 0;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const button = host.parentElement!.querySelector<HTMLButtonElement>('[data-bowl-playback]')!;
  let frame = 0,
    last = 0,
    elapsed = 0,
    target = 0;
  let visible = false,
    paused = false;
  function paint() {
    if (stage && bowl) {
      bowl.pose(elapsed);
      bowl.group.rotation.y = yaw + 0.09 * Math.sin((elapsed * Math.PI) / 4);
      stage.renderer.render(stage.scene, stage.camera);
    } else {
      const tile = Math.floor(elapsed * 16) % 128;
      host.style.backgroundPosition =
        ((tile % 16) * 100) / 15 + '% ' + (Math.floor(tile / 16) * 100) / 7 + '%';
    }
  }
  function tick(now: number) {
    frame = 0;
    if (last) elapsed += Math.min(now - last, 100) / 1000;
    last = now;
    yaw += (target - yaw) * 0.16;
    paint();
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (motion.matches) {
      elapsed = 0;
      target = yaw = 0;
      paint();
    }
    button.hidden = motion.matches;
    button.title = paused ? 'Play animation' : 'Pause animation';
    button.setAttribute('aria-label', button.title);
    button.toggleAttribute('data-paused', paused);
    if (visible && !document.hidden && !paused && !motion.matches) frame = requestAnimationFrame(tick);
  }
  function toggle() {
    paused = !paused;
    sync();
  }
  function resize() {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    if (stage) {
      const { camera, renderer } = stage;
      const half = Math.max(1.64, (2.25 * height) / width);
      camera.top = half;
      camera.bottom = -half;
      camera.right = (half * width) / height;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }
    host.dataset.ready = stage ? 'live' : 'frames';
    paint();
  }
  function point(event: PointerEvent) {
    const rect = host.getBoundingClientRect();
    target = ((event.clientX - rect.left) / rect.width - 0.5) * 0.85;
  }
  function reset() {
    target = 0;
  }
  const size = new ResizeObserver(resize);
  size.observe(host);
  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  viewport.observe(host);
  button.addEventListener('click', toggle);
  host.addEventListener('pointermove', point);
  host.addEventListener('pointerleave', reset);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  return () => {
    size.disconnect();
    viewport.disconnect();
    cancelAnimationFrame(frame);
    button.hidden = true;
    button.removeEventListener('click', toggle);
    host.removeEventListener('pointermove', point);
    host.removeEventListener('pointerleave', reset);
    document.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
    delete host.dataset.ready;
    stage?.dispose();
  };
}
