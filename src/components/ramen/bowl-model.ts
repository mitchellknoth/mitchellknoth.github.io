import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Texture,
  Vector3,
} from 'three';
import { fragment, vertex } from './glaze';
import type { Measure } from '../../data/ramen';

export type Ingredient = Exclude<Measure, 'Overall' | 'Vibe & service'>;
type Part = 'bowl' | 'egg' | 'meat' | 'garnish' | 'nest' | 'strands' | 'sticks';

// See scripts/ramen/model.py. Each piece is an indexed mesh with interleaved 16-byte vertices.
// Views into the same download preserve the baked colours without expanding to float arrays.
function unpack(data: ArrayBuffer, material: ShaderMaterial, group: Group) {
  const parts = {} as Record<Part, Mesh>;
  const header = new DataView(data);
  const decoder = new TextDecoder();
  let offset = 0;
  while (offset < data.byteLength) {
    const name = decoder.decode(new Uint8Array(data, offset, 8)).replace(/\0/g, '') as Part;
    const vertices = header.getUint32(offset + 8, true);
    const count = header.getUint32(offset + 12, true);
    offset += 16;
    const geometry = new BufferGeometry();
    const coordinates = new InterleavedBuffer(new Int16Array(data, offset, vertices * 8), 8);
    geometry.setAttribute('position', new InterleavedBufferAttribute(coordinates, 3, 0));
    geometry.setAttribute('flex', new InterleavedBufferAttribute(coordinates, 1, 3));
    const signed = new InterleavedBuffer(new Int8Array(data, offset, vertices * 16), 16);
    geometry.setAttribute('surface', new InterleavedBufferAttribute(signed, 4, 8));
    const bytes = new InterleavedBuffer(new Uint8Array(data, offset, vertices * 16), 16);
    geometry.setAttribute('paint', new InterleavedBufferAttribute(bytes, 4, 12, true));
    offset += vertices * 16;
    geometry.setIndex(new BufferAttribute(new Uint16Array(data, offset, count), 1));
    offset += (count * 2 + 3) & ~3;
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.frustumCulled = false;
    group.add(mesh);
    parts[name] = mesh;
  }
  return parts;
}

function shadow() {
  const floor = new Mesh(
    new PlaneGeometry(6, 5),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `varying vec2 p;
      void main() {
        float foot = 1.-smoothstep(.48,.81,length(p));
        float body = exp(-1.52 * dot(p,p));
        vec2 q = p - vec2(.51,.26);
        float shade = exp(-1.25 * dot(q*vec2(.82,1.),q));
        float fade = 1. - smoothstep(.95,1.48,-p.y);
        gl_FragColor = vec4(.10,.065,.02, fade * (foot*.41 + body*.48 + shade*.35));
      }`,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.012;
  return floor;
}

export async function makeBowl(signal: AbortSignal) {
  const pattern = new Image();
  pattern.src = '/ramen/porcelain.svg';
  const [data] = await Promise.all([
    fetch('/ramen/counter.bin', { signal }).then((res) => {
      if (!res.ok) throw Error('Bowl unavailable');
      return res.arrayBuffer();
    }),
    pattern.decode(),
  ]);
  signal.throwIfAborted();
  const china = new Texture(pattern);
  china.needsUpdate = true;
  const pull = new Vector3();
  const material = new ShaderMaterial({
    uniforms: { china: { value: china }, pull: { value: pull }, open: { value: 0 } },
    vertexShader: vertex,
    fragmentShader: fragment,
    side: DoubleSide,
  });
  const group = new Group();
  const parts = unpack(data, material, group);
  const floor = shadow();
  const offset = new Vector3();
  function pose(time: number, yaw: number, open: number, highlights?: Record<Ingredient, number>) {
    group.rotation.y = yaw * (1 - open);
    material.uniforms.open.value = open;
    const rise = (key: Ingredient) => (highlights?.[key] ?? 0) * 0.14 * open;
    // Dip as the handles turn away. Their depth projects upwards, and the fixed camera
    // would otherwise cut the tips off halfway through a spin.
    const a = group.rotation.y;
    const depth = 2.112 * Math.sin(a) + 0.93 * Math.cos(a);
    const dip = Math.max(0, depth - 0.93) * 0.64;
    const wave = (time * Math.PI) / 3;
    const lift = 0.082 * Math.sin(2 * wave) - 0.41 * Math.sin(wave / 2) ** 4;
    // Always land on the label anchors, even if opened mid-slurp.
    pull.set(0.064 * Math.sin(time * 1.24), lift - dip, 0.04 * Math.sin(time * 1.7)).multiplyScalar(1 - open);
    pull.y -= 0.81 * open;
    parts.sticks.position.copy(pull);
    offset.set(0.12 * open, 2.77 * open + rise('Noodles'), -0.05 * open);
    parts.sticks.position.add(offset);
    parts.strands.position.copy(offset);
    parts.nest.position.copy(offset);
    parts.nest.scale.set(1 - 0.11 * open, 1, 1 - 0.31 * open);
    parts.garnish.scale.set(1 - 0.16 * open, 1 - 0.15 * open, 1 - 0.34 * open);
    parts.egg.position.set(0.832 * open, 2.516 * open + rise('Egg'), -0.13 * open);
    parts.meat.position.set(-0.848 * open, 2.6 * open + rise('Meat'), 0);
    parts.garnish.position.set(0.147 * open, 1.307 * open + rise('Toppings'), 0.03 * open);
    parts.bowl.position.y = rise('Broth');
  }
  return { group, floor, pose, dispose: () => china.dispose() };
}
