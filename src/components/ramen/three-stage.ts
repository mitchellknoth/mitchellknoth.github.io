import { Mesh, OrthographicCamera, Scene, WebGLRenderer } from 'three';

// Both illustrations render on demand; each releases its GPU resources on navigation.
export function createStage(host: HTMLElement) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!context) throw new Error('WebGL unavailable');
  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const scene = new Scene();
  const camera = new OrthographicCamera(-2, 2, 2, -2, 0.01, 100);
  function dispose() {
    scene.traverse((item) => {
      if (item instanceof Mesh) {
        item.geometry.dispose();
        const materials = Array.isArray(item.material) ? item.material : [item.material];
        for (const material of materials) material.dispose();
      }
    });
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }
  return { renderer, scene, camera, dispose };
}
