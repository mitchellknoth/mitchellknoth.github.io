// Run against Astro dev after changing the bowl, its lighting or its camera.
import { chromium } from 'playwright';
import sharp from 'sharp';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1380, height: 1200 } });
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.route('**/bowl-poster', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0"></body>',
    }),
  );
  await page.goto(new URL('/bowl-poster', process.argv[2] || 'http://127.0.0.1:4321').href);
  const shots = [
    ['bowl'],
    ['ingredients'],
    ['overall', ['bowl', 'egg', 'meat', 'garnish', 'nest'], 0, 0.9, 3.92],
    ['broth', ['bowl'], 0, 0.81, 3.92],
    ['egg', ['egg'], 0.9, 0.95, 1.4],
    ['meat', ['meat'], -0.89, 1.03, 2.04],
    ['noodles', ['nest', 'strands', 'sticks'], 0.47, 1.87, 3.66],
    ['toppings', ['garnish'], 0, 1.5, 3.38],
    ['service', ['sticks'], -0.86, 2.79, 3.22],
  ];
  for (const [name, pieces, x, y, width] of shots) {
    if (pieces) await page.setViewportSize({ width: 320, height: 320 });
    await page.evaluate(
      async ({ name, pieces, x, y, width }) => {
        const { makeBowl } = await import('/src/components/ramen/bowl-model.ts');
        const { drawBowl } = await import('/src/components/ramen/hero-scene.ts');
        const { createStage } = await import('/src/components/ramen/three-stage.ts');
        document.body.replaceChildren();
        const model = await makeBowl(new AbortController().signal);
        const stage = createStage(document.body);
        stage.scene.add(model.group, model.floor);
        stage.renderer.setSize(innerWidth, innerHeight);
        drawBowl(stage, model, innerWidth / innerHeight, Number(name === 'ingredients'));
        if (pieces) {
          const { camera, scene, renderer } = stage;
          model.floor.visible = false;
          for (const mesh of model.group.children) mesh.visible = pieces.includes(mesh.name);
          if (name === 'service') camera.rotation.z = -0.55;
          if (name === 'broth') model.group.children[0].material.uniforms.open.value = 1;
          camera.left = x - width / 2;
          camera.right = x + width / 2;
          camera.bottom = y - width / 2;
          camera.top = y + width / 2;
          camera.updateProjectionMatrix();
          renderer.render(scene, camera);
        }
      },
      { name, pieces, x, y, width },
    );
    const frame = await page.screenshot({ omitBackground: true });
    if (errors.length) throw new Error(errors.join('\n'));
    await sharp(frame)
      .resize(pieces ? 160 : 1380)
      .webp({ quality: 92 })
      .toFile(`public/ramen/${name}.webp`);
  }
} finally {
  await browser.close();
}
