import { HemisphereLight, DirectionalLight, Mesh, MeshStandardMaterial, SphereGeometry, SRGBColorSpace, Texture } from 'three';
import { createStage } from './three-stage';

import { radians, type GlobeFrame, type GlobeView } from './globe-view';

export async function mountGlobe(host: HTMLElement) {
  const image = new Image();
  // Equirectangular Natural Earth II shaded relief, styled with the 1:50m land and lake masks.
  image.src = '/maps/ramen-atlas.webp';
  await image.decode();
  let stage;
  try {
    stage = createStage(host);
  } catch {
    return softwareGlobe(host, image);
  }
  const { renderer, camera, scene, dispose } = stage;
  const texture = new Texture(image);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  const earth = new Mesh(
    new SphereGeometry(1, 96, 64),
    new MeshStandardMaterial({ map: texture, roughness: 1, color: 0xf7faf7 }),
  );
  // Neutral daylight keeps the ocean and land distinguishable on the printed atlas.
  scene.traverse(node => {
    if (node instanceof HemisphereLight) { node.color.set(0xffffff); node.groundColor.set(0xd9e2dc); }
    if (node instanceof DirectionalLight) { node.color.set(0xffffff); node.intensity=1.25; }
  });
  scene.add(earth);
  camera.position.z = 10;
  let lastWidth = 0,
    lastHeight = 0;
  return {
    draw(view: GlobeView, f: GlobeFrame) {
      if (f.width !== lastWidth || f.height !== lastHeight) {
        renderer.setSize(f.width, f.height, false);
        lastWidth = f.width;
        lastHeight = f.height;
      }
      camera.left = -f.cx / f.radius;
      camera.right = (f.width - f.cx) / f.radius;
      camera.top = f.cy / f.radius;
      camera.bottom = (f.cy - f.height) / f.radius;
      camera.updateProjectionMatrix();
      earth.rotation.set(view.lat * radians, (-90 - view.lon) * radians, 0);
      renderer.render(scene, camera);
    },
    dispose() {
      texture.dispose();
      dispose();
    },
  };
}

// Sample the same atlas on a sphere when embedded browsers disable WebGL.
function softwareGlobe(host: HTMLElement, image: HTMLImageElement) {
  const atlas = document.createElement('canvas');
  atlas.width = 2048;
  atlas.height = 1024;
  const source = atlas.getContext('2d')!;
  source.drawImage(image, 0, 0, atlas.width, atlas.height);
  const pixels = source.getImageData(0, 0, atlas.width, atlas.height).data;
  const canvas = document.createElement('canvas');
  host.append(canvas);
  const ctx = canvas.getContext('2d')!;
  return {
    draw(view: GlobeView, f: GlobeFrame) {
      const scale = Math.min(1, 760 / f.width);
      canvas.width = Math.round(f.width * scale);
      canvas.height = Math.round(f.height * scale);
      const bitmap = ctx.createImageData(canvas.width, canvas.height);
      const c = Math.cos(view.lat * radians),
        s = Math.sin(view.lat * radians);
      for (let y = 0; y < canvas.height; y++) {
        const north = (f.cy - y / scale) / f.radius;
        for (let x = 0; x < canvas.width; x++) {
          const east = (x / scale - f.cx) / f.radius,
            depth = 1 - east * east - north * north;
          if (depth < 0) continue;
          const z = Math.sqrt(depth);
          const lon = view.lon * radians + Math.atan2(east, z * c - north * s);
          const lat = Math.asin(Math.min(1, Math.max(-1, north * c + z * s)));
          const u = ((Math.floor((lon / (2 * Math.PI) + 0.5) * atlas.width) % atlas.width) + atlas.width) % atlas.width;
          const v = Math.min(atlas.height-1, Math.floor((0.5 - lat / Math.PI) * atlas.height));
          const src = (v * atlas.width + u) * 4,
            dst = (y * canvas.width + x) * 4,
            shade = 0.73 + 0.24 * z + 0.08 * north - 0.05 * east;
          for (let k = 0; k < 3; k++) bitmap.data[dst + k] = pixels[src + k] * shade;
          bitmap.data[dst + 3] = 255;
        }
      }
      ctx.putImageData(bitmap, 0, 0);
    },
    dispose() {
      canvas.remove();
    },
  };
}
