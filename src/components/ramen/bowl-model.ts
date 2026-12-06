import {
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';

export function makeBowl() {
  const group = new Group();
  const clay = new MeshStandardMaterial({ vertexColors: true, roughness: 0.37, side: DoubleSide });
  const section = [
    [0.03, -0.82],
    [0.44, -0.82],
    [0.46, -0.73],
    [0.64, -0.66],
    [0.94, -0.46],
    [1.22, -0.18],
    [1.42, 0.16],
    [1.5, 0.38],
    [1.48, 0.43],
    [1.42, 0.43],
    [1.38, 0.31],
    [0.03, -0.66],
  ];
  const shell = new LatheGeometry(
    section.map(([r, y]) => new Vector2(r, y)),
    80,
  ).toNonIndexed();
  const colors: number[] = [];
  for (let i = 0; i < shell.attributes.position.count; i += 3) {
    const triangle = i / 3;
    const band = Math.floor(triangle / 2) % (section.length - 1);
    const segment = Math.floor(triangle / (2 * (section.length - 1)));
    const stripe = segment % 10 < 2;
    const color = new Color(band >= 7 || band === 1 || (band >= 3 && stripe) ? '#ffe4b0' : '#ae342b');
    for (let n = 0; n < 3; n++) colors.push(color.r, color.g, color.b);
  }
  shell.setAttribute('color', new Float32BufferAttribute(colors, 3));
  group.add(new Mesh(shell, clay));
  const material = (color: string) => new MeshStandardMaterial({ color, roughness: 0.55 });
  function solid(
    geometry: Mesh['geometry'],
    surface: MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new Mesh(geometry, surface);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  const broth = solid(new CylinderGeometry(1.405, 1.38, 0.04, 64), material('#b7591e'), 0, 0.32, 0);
  broth.material.roughness = 0.25;
  const noodles = material('#f5c86c');
  const surfaceNoodles = new Group();
  group.add(surfaceNoodles);
  for (let i = 0; i < 9; i++) {
    const path = Array.from({ length: 36 }, (_, j) => {
      const t = j / 35,
        angle = t * Math.PI * 2.2 + i * 0.48;
      const r = 0.34 + i * 0.065 + 0.075 * Math.sin(angle * 4 + i);
      return new Vector3(
        -0.26 + r * Math.cos(angle),
        0.358 + 0.022 * Math.sin(angle * 3 + i),
        r * 0.77 * Math.sin(angle),
      );
    });
    surfaceNoodles.add(
      new Mesh(new TubeGeometry(new CatmullRomCurve3(path), 55, 0.028, 5, false), noodles),
    );
  }
  function oval(color: string, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    const mesh = solid(new SphereGeometry(1, 32, 16), material(color), x, y, z);
    mesh.scale.set(rx, ry, rz);
    return mesh;
  }
  const egg = new Group();
  const white = oval('#ffebc5', 0, 0, 0, 0.36, 0.13, 0.49);
  const yolk = oval('#f19a20', 0, 0.115, 0.035, 0.21, 0.06, 0.235);
  egg.add(white, yolk);
  egg.position.set(0.64, 0.5, 0.33);
  egg.rotation.set(0.1, 0.6, 0.25);
  group.add(egg);
  const pork = oval('#be8059', -0.42, 0.42, -0.64, 0.55, 0.09, 0.34);
  pork.rotation.y = -0.3;
  const fat = material('#f3c797');
  const spiral = Array.from({ length: 60 }, (_, i) => {
    const t = i / 59,
      a = t * Math.PI * 4.5;
    return new Vector3(
      -0.42 + 0.42 * t * Math.cos(a),
      0.502 - 0.035 * t * t,
      -0.64 + 0.24 * t * Math.sin(a),
    );
  });
  solid(new TubeGeometry(new CatmullRomCurve3(spiral), 64, 0.025, 5, false), fat, 0, 0, 0);
  const green = material('#526f38');
  const ring = new TorusGeometry(0.069, 0.019, 7, 14);
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4,
      r = 0.33 * Math.sqrt(i / 12);
    solid(ring, green, 0.57 + r * Math.cos(a), 0.39 + (i % 3) * 0.013, -0.41 + r * Math.sin(a)).rotation.x =
      -1.35 + (i % 3) * 0.14;
  }
  const wood = material('#613b2a');
  const grip = new Group();
  group.add(grip);
  const sticks = [-1, 1].map(() => {
    const geometry = new CylinderGeometry(0.033, 0.014, 2.23, 12);
    geometry.translate(0, 1.115, 0); // Pivot at the tip that grips the noodles.
    const stick = new Mesh(geometry, wood);
    grip.add(stick);
    return stick;
  });

  const strands = new Group();
  group.add(strands);
  for (let i = 0; i < 4; i++) {
    const points = Array.from({ length: 24 }, (_, j) => {
      const t = j / 23;
      return new Vector3(
        (i - 1.5) * 0.019 + t * ((i - 1.5) * 0.15 + 0.085 * Math.sin(t * 9 + i)),
        -t,
        t * (0.12 * Math.sin(t * 6 + i) + 0.09),
      );
    });
    strands.add(new Mesh(new TubeGeometry(new CatmullRomCurve3(points), 32, 0.021, 6, false), noodles));
  }
  const rippleMaterial = new MeshStandardMaterial({
    color: '#efb759',
    transparent: true,
    depthWrite: false,
  });
  const ripple = solid(new TorusGeometry(0.46, 0.012, 6, 64), rippleMaterial, -0.18, 0.35, 0.16);
  ripple.rotation.x = -Math.PI / 2;
  const up = new Vector3(0, 1, 0),
    direction = new Vector3();
  const ease = (x: number) => {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
  };
  function pose(seconds: number) {
    const t = seconds % 8;
    const stir = ease(t / 2.8) * Math.PI * 4;
    const lift = ease((t - 3.15) / 1.35) * (1 - ease((t - 5.65) / 1.1));
    const pinch = ease((t - 2.75) / 0.45) * (1 - ease((t - 6.65) / 0.42));
    const sway = lift * Math.sin((t - 4.5) * 4);
    grip.position.set(
      -0.18 + 0.44 * Math.sin(stir) + sway * 0.085,
      0.37 + 1.03 * lift,
      0.16 + 0.25 * (1 - Math.cos(stir)),
    );
    sticks.forEach((stick, i) => {
      const side = i * 2 - 1;
      stick.position.x = side * (0.088 - 0.065 * pinch);
      direction.set(1.65, 1.21 - 0.79 * lift, -0.72 + side * 0.11 + 0.13 * Math.sin(stir)).normalize();
      stick.quaternion.setFromUnitVectors(up, direction);
    });
    surfaceNoodles.rotation.y = -0.22 * Math.sin(stir);
    strands.visible = lift > 0.012;
    strands.position.copy(grip.position);
    strands.scale.y = 1.03 * lift + 0.01;
    strands.rotation.y = sway * 0.36;
    const splash = (t - 6.47) / 0.95;
    ripple.visible = splash > 0 && splash < 1;
    if (ripple.visible) {
      ripple.scale.setScalar(0.35 + 1.65 * ease(splash));
      rippleMaterial.opacity = 0.7 * Math.sin(Math.PI * splash);
    }
  }
  pose(0);
  return { group, pose };
}
