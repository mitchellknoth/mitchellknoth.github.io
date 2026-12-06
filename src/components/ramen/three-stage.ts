import { DirectionalLight, HemisphereLight, Mesh, OrthographicCamera, Scene, WebGLRenderer } from 'three';

// Both illustrations render on demand; each releases its GPU resources on navigation.
export function createStage(host: HTMLElement) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const scene = new Scene();
  const camera = new OrthographicCamera(-2, 2, 2, -2, 0.01, 100);
  scene.add(new HemisphereLight(0xfff3dd, 0xd29b73, 2));
  const key = new DirectionalLight(0xffedd4, 2.2);
  key.position.set(-4, 7, 4);
  scene.add(key);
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
