// Offline miniature set for the homepage film. Dimensions are in miniature stage units.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.setSize(1200, 520);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#b99473');
const camera = new THREE.OrthographicCamera(-9, 9, 3.9, -3.9, 0.1, 80);
const clay = new Map();
function mesh(parent, geometry, color, x, y, z) {
  if (!clay.has(color))
    clay.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.94 }));
  const part = new THREE.Mesh(geometry, clay.get(color));
  part.position.set(x, y, z);
  part.castShadow = part.receiveShadow = true;
  parent.add(part);
  return part;
}
function box(parent, x, y, z, w, h, d, color) {
  return mesh(
    parent,
    new RoundedBoxGeometry(w, h, d, 2, Math.min(0.09, w / 4, h / 4, d / 4)),
    color,
    x,
    y,
    z,
  );
}
function lump(parent, x, y, z, w, h, d, color) {
  const part = mesh(
    parent,
    new THREE.SphereGeometry(1, 20, 14),
    color,
    x,
    y,
    z,
  );
  part.scale.set(w, h, d);
  return part;
}
function rope(parent, points, radius, color) {
  const path = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p)),
  );
  return mesh(
    parent,
    new THREE.TubeGeometry(path, 20, radius, 8, false),
    color,
    0,
    0,
    0,
  );
}
function sign(parent, label, width, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 768, 112);
  ctx.fillStyle = '#fff0cf';
  ctx.font = 'bold 74px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText(label, 384, 83);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 0.58),
    new THREE.MeshStandardMaterial({ map }),
  );
  plaque.position.set(0, 2.85, -0.55);
  parent.add(plaque);
}

const teal = '#3b6e74',
  pine = '#44634c',
  brick = '#ad4d37',
  ivory = '#e6cfa5',
  ink = '#323a38';
box(scene, 0, -0.64, 0, 100, 1, 100, '#bd9975');
function shop(x, label, color) {
  const set = new THREE.Group();
  scene.add(set);
  set.position.x = x;
  box(set, 0, -0.04, 0, 4.85, 0.28, 3.4, '#aa7751');
  box(set, 0, 1.62, -1, 4.3, 3.24, 0.68, color);
  box(set, 0, 3.32, -0.94, 4.6, 0.24, 1.04, color);
  sign(set, label, 3.68, color);
  box(set, 0, 1.15, 0.03, 3.85, 0.23, 1.42, '#a56b44');
  for (const x of [-1.64, 1.64]) box(set, x, 0.57, 0.35, 0.2, 1.05, 0.24, ink);
  return set;
}
const lab = shop(-5, 'AI R&D', teal);
box(lab, -0.42, 1.95, -0.22, 1.85, 1.24, 0.45, ivory);
box(lab, -0.42, 1.96, 0.03, 1.59, 0.99, 0.09, ink);
const nodes = [
  [-1, 2.09, 0.1],
  [-0.48, 1.78, 0.1],
  [0.13, 2.18, 0.1],
];
rope(lab, nodes, 0.024, '#8cc5af');
for (const p of nodes) lump(lab, ...p, 0.086, 0.086, 0.04, '#ebbd6a');
box(lab, -0.45, 1.34, 0.52, 1.64, 0.13, 0.52, ivory);
for (let i = 0; i < 8; i++)
  box(lab, -1.06 + i * 0.17, 1.414, 0.52, 0.115, 0.03, 0.24, ink);
for (let i = 0; i < 3; i++) {
  box(lab, 1.4, 1.44 + i * 0.36, -0.01, 0.74, 0.31, 0.72, ink);
  lump(lab, 1.19, 1.44 + i * 0.36, 0.36, 0.06, 0.06, 0.03, '#cfab56');
}
const oak = shop(0, 'Oakline', pine);
for (let i = 0; i < 4; i++) {
  const binder = box(
    oak,
    -1.53 + i * 0.25,
    1.68,
    0.06,
    0.21,
    0.8,
    0.58,
    [ivory, teal, brick, ivory][i],
  );
  binder.rotation.z = i === 3 ? -0.14 : 0;
  box(oak, -1.53 + i * 0.25, 1.78, 0.365, 0.14, 0.17, 0.025, '#e8ca9b');
}
for (let i = 0; i < 3; i++) {
  box(oak, 0.56 + i * 0.31, 2.07, -0.5, 0.68, 0.87, 0.075, ivory).rotation.z =
    (i - 1) * 0.12;
  for (let j = 0; j < 3; j++)
    box(
      oak,
      0.56 + i * 0.31,
      2.22 - j * 0.14,
      -0.44 + i * 0.012,
      0.32,
      0.027,
      0.02,
      pine,
    );
}
for (let i = 0; i < 4; i++)
  box(oak, 0.8, 1.32 + i * 0.08, 0.35, 1.13, 0.07, 0.73, ivory).rotation.y =
    i * 0.07;
const stand = shop(5, 'Ramen', brick);
for (let i = 0; i < 7; i++) {
  const cloth = box(
    stand,
    -1.77 + i * 0.59,
    2.35,
    -0.03,
    0.57,
    0.48,
    0.14,
    i % 2 ? ivory : brick,
  );
  cloth.rotation.z = 0.025 * Math.sin(i);
}
const steam = [];
for (const x of [-1.06, 0.78]) {
  const profile = [
    [0.19, 0],
    [0.32, 0.06],
    [0.51, 0.24],
    [0.58, 0.4],
    [0.53, 0.42],
    [0.48, 0.34],
  ];
  mesh(
    stand,
    new THREE.LatheGeometry(
      profile.map(([x, y]) => new THREE.Vector2(x, y)),
      36,
    ),
    ivory,
    x,
    1.28,
    0.28,
  );
  lump(stand, x, 1.62, 0.28, 0.49, 0.05, 0.49, '#ab632c');
  for (let i = 0; i < 3; i++)
    rope(
      stand,
      [
        [x - 0.28, 1.69, 0.19 + i * 0.1],
        [x - 0.05, 1.7, 0.23 + i * 0.1],
        [x + 0.24, 1.68, 0.12 + i * 0.1],
      ],
      0.025,
      '#efbd67',
    );
  lump(stand, x + 0.19, 1.72, 0.25, 0.15, 0.14, 0.09, ivory);
  lump(stand, x + 0.19, 1.72, 0.33, 0.075, 0.075, 0.02, '#ee9e36');
  for (const dx of [0, 0.09])
    rope(
      stand,
      [
        [x + 0.23 + dx, 1.64, 0.18],
        [x + 0.52 + dx, 2.27, -0.02],
      ],
      0.027,
      '#5d4031',
    );
  steam.push(
    rope(
      stand,
      [
        [x - 0.18, 1.79, 0.2],
        [x - 0.24, 1.96, 0.2],
        [x - 0.15, 2.14, 0.2],
      ],
      0.029,
      '#ead7b8',
    ),
  );
}
// A little potted oak and a paper lantern distinguish the two storefronts in silhouette.
mesh(
  oak,
  new THREE.CylinderGeometry(0.25, 0.18, 0.38, 16),
  '#ac6548',
  1.58,
  1.48,
  0.13,
);
rope(
  oak,
  [
    [1.58, 1.63, 0.13],
    [1.55, 1.92, 0.13],
    [1.61, 2.2, 0.13],
  ],
  0.045,
  '#604935',
);
for (let i = 0; i < 6; i++) {
  const direction = i % 2 ? 1 : -1;
  const leaf = lump(
    oak,
    1.57 + direction * 0.115,
    1.8 + i * 0.07,
    0.14,
    0.17,
    0.085,
    0.1,
    i % 3 ? '#729456' : '#8daa62',
  );
  leaf.rotation.z = direction * 0.48;
}
rope(
  stand,
  [
    [-1.74, 3.28, -0.4],
    [-1.74, 2.75, 0.17],
  ],
  0.028,
  ink,
);
lump(stand, -1.74, 2.5, 0.19, 0.26, 0.36, 0.24, '#ec9f57');
for (const y of [2.18, 2.8]) box(stand, -1.74, y, 0.19, 0.27, 0.065, 0.22, ink);
// A scarf and satchel keep the little traveler recognizable through each set.
const traveler = new THREE.Group();
scene.add(traveler);
const skin = '#bc815c',
  coat = '#ce883c',
  pants = '#344e59',
  hair = '#533a2f';
lump(traveler, 0, 1.08, 0, 0.4, 0.51, 0.28, coat);
lump(traveler, 0, 1.77, 0, 0.37, 0.42, 0.34, skin);
lump(traveler, 0, 2.01, -0.035, 0.385, 0.23, 0.34, hair);
for (let i = 0; i < 5; i++)
  lump(traveler, -0.27 + i * 0.12, 2.08, 0.105, 0.145, 0.16, 0.17, hair);
for (const x of [-0.14, 0.14])
  lump(traveler, x, 1.82, 0.302, 0.041, 0.053, 0.026, ink);
lump(traveler, 0, 1.71, 0.33, 0.084, 0.097, 0.083, skin);
lump(traveler, 0, 1.45, 0.01, 0.33, 0.115, 0.28, '#914b37');
rope(
  traveler,
  [
    [-0.24, 1.4, 0.17],
    [0, 1.12, 0.3],
    [0.32, 0.86, 0.18],
  ],
  0.045,
  hair,
);
box(traveler, 0.34, 0.83, 0.11, 0.26, 0.34, 0.36, hair);
const legs = [],
  arms = [];
for (const side of [-1, 1]) {
  const leg = new THREE.Group();
  traveler.add(leg);
  leg.position.set(side * 0.18, 0.75, 0);
  legs.push(leg);
  lump(leg, 0, -0.29, 0, 0.145, 0.34, 0.15, pants);
  lump(leg, 0, -0.56, 0.07, 0.16, 0.123, 0.23, hair);
  const arm = new THREE.Group();
  traveler.add(arm);
  arm.position.set(side * 0.34, 1.32, 0);
  arms.push(arm);
  lump(arm, side * 0.055, -0.2, 0, 0.13, 0.28, 0.145, coat);
  lump(arm, side * 0.07, -0.44, 0.02, 0.108, 0.123, 0.12, skin);
}
scene.add(new THREE.HemisphereLight('#fff2d4', '#c69e86', 2.05));
const key = new THREE.DirectionalLight('#fff0d3', 3.0);
key.position.set(-6, 10, 8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -12, right: 12, top: 8, bottom: -8 });
key.shadow.normalBias = 0.027;
scene.add(key);
window.renderFrame = (phase) => {
  const a = phase * Math.PI * 2,
    stride = a * 14;
  traveler.position.set(
    5.85 * Math.sin(a),
    -0.19 + 0.066 * Math.abs(Math.sin(stride)),
    2.04 + 0.3 * Math.cos(a),
  );
  traveler.rotation.y = 1.0 * Math.tanh(7 * Math.cos(a));
  for (let i = 0; i < 2; i++) {
    const swing = Math.sin(stride + i * Math.PI);
    legs[i].rotation.x = 0.64 * swing;
    arms[i].rotation.x = -0.48 * swing;
  }
  steam.forEach((s, i) => (s.position.y = 0.05 * Math.sin(a * 6 + i)));
  camera.position.set(1.1 + 0.52 * Math.sin(a), 5.2, 15);
  camera.lookAt(0.52 * Math.sin(a), 1.26, 0);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/jpeg', 0.94).split(',')[1];
};
