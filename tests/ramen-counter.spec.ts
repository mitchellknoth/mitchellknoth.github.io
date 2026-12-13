import { expect, test, type Page } from '@playwright/test';

const route = '/extras/ramen/';
const dish = (page: Page) => page.locator('ramen-bowl');
const turn = (page: Page) => page.locator('.counter .turn');
const parts = (page: Page) => page.locator('#bowl-parts');
const toggle = (page: Page) => page.locator('.counter .separate');

async function openCounter(page: Page) {
  await page.goto(route);
  await expect(dish(page)).toHaveAttribute('data-ready', 'live', { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
}

// Both passes use the same orthographic camera. Read the rendered projection, so
// swapping a button label without moving the bowl cannot satisfy the test.
async function cameraWidth(page: Page) {
  return page.evaluate(() => {
    const gl = document.querySelector<HTMLCanvasElement>('ramen-bowl canvas')!.getContext('webgl2')!;
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    const projection = gl.getUniform(program, gl.getUniformLocation(program, 'projectionMatrix')!);
    return 2 / projection[0];
  });
}

async function capture(page: Page, name: string) {
  const dir = process.env.RAMEN_CAPTURE_DIR;
  if (!dir) return;
  await page.addStyleTag({ content: 'astro-dev-toolbar { display: none !important }' });
  await page.screenshot({ path: dir + '/' + page.viewportSize()!.width + '-' + name + '.png' });
}

for (const theme of ['light', 'dark'] as const) {
  test(`${theme} ramen turns on drag, separates on tap and ranks from the actual egg`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ colorScheme: theme });
    await openCounter(page);
    await expect(dish(page).locator('img').first()).toBeHidden();
    expect(await cameraWidth(page)).toBeCloseTo(5.05);
    await capture(page, theme + '-bowl');

    const box = (await turn(page).boundingBox())!;
    await page.mouse.move(box.x + 0.3 * box.width, box.y + 0.55 * box.height);
    await page.mouse.down();
    await page.mouse.move(box.x + 0.57 * box.width, box.y + 0.55 * box.height, { steps: 5 });
    await page.mouse.up();
    await expect(dish(page)).toHaveAttribute('data-turned');
    await expect(turn(page)).toHaveAttribute('aria-expanded', 'false');
    await capture(page, theme + '-turned');
    await turn(page).click();
    await expect.poll(() => cameraWidth(page)).toBeCloseTo(7.5);
    await expect(parts(page)).toHaveCSS('opacity', '1');
    const targets = await parts(page)
      .locator('button')
      .evaluateAll((buttons) =>
        buttons.map((button) => {
          const { width, height } = button.getBoundingClientRect();
          return Math.min(width, height);
        }),
      );
    expect(targets).toHaveLength(5);
    expect(Math.min(...targets)).toBeGreaterThanOrEqual(44);
    // The centres of the painted food and the printed names must both be interactive.
    const hit = await dish(page).evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [
        [0.51, 0.23],
        [0.27, 0.32],
        [0.73, 0.33],
        [0.49, 0.5],
        [0.5, 0.71],
      ].map(
        ([u, v]) => document.elementFromPoint(x + width * u, y + height * v)?.closest('button')?.dataset.part,
      );
    });
    expect(hit).toEqual(['Noodles', 'Meat', 'Egg', 'Toppings', 'Broth']);
    const x = box.x + 0.73 * box.width,
      y = box.y + 0.33 * box.height;
    await page.mouse.move(x, y);
    await expect(page.locator('.counter-copy')).toContainText('Best egg');
    await expect(page.locator('.counter-copy')).toContainText('3 bowls tied for first');
    await capture(page, theme + '-ingredients');
    await page.mouse.click(x, y);
    await expect(page.getByLabel('Rank by')).toHaveValue('Egg');
    await expect(page.locator('#board')).toBeInViewport();
    await expect.poll(async () => (await page.locator('#standings').boundingBox())!.y).toBeLessThan(16);
    await expect(page.locator('.rank-row').first()).toHaveAccessibleName(
      'Rank 01, KC Craft Ramen, KC Black (Black Garlic Oil), Overland Park, Kansas, 9.0 / 10. Egg scorecard',
    );
    await expect(page.locator('.leading')).toHaveCount(3);
    await expect(page.getByLabel('Mapped bowl')).toHaveValue('kc-black');
    await page.locator('.rank-row').first().click();
    await expect(page.locator('.score-detail:visible .selected-score')).toContainText('Egg');
    await capture(page, theme + '-egg');
  });
}

test('keyboard controls work with reduced motion and return focus to the opener', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCounter(page);
  await expect(page.getByRole('button', { name: 'Pause animation' })).toBeHidden();
  // Compare with the identical keyboard focus ring on both sides of the turn.
  await turn(page).focus();
  const front = await dish(page).screenshot();
  await turn(page).press('ArrowLeft');
  await expect(dish(page)).toHaveAttribute('data-turned');
  await expect.poll(async () => (await dish(page).screenshot()).equals(front)).toBe(false);
  await turn(page).press('Home');
  await expect.poll(async () => (await dish(page).screenshot()).equals(front)).toBe(true);

  await toggle(page).press('Enter');
  await expect(parts(page).getByRole('button', { name: 'Noodles' })).toBeFocused();
  await expect.poll(() => cameraWidth(page)).toBeCloseTo(7.5);
  await page.keyboard.press('Escape');
  await expect(toggle(page)).toBeFocused();
  await expect(parts(page)).toHaveAttribute('inert');
  await expect.poll(() => cameraWidth(page)).toBeCloseTo(5.05);
  await turn(page).press('Space');
  const broth = parts(page).getByRole('button', { name: 'Broth' });
  await broth.press('Enter');
  await expect(page.locator('#board')).toBeFocused();
  await expect(page.getByLabel('Rank by')).toHaveValue('Broth');
  await expect(page.locator('#board')).toBeInViewport();
  await page
    .locator('.guide-menu')
    .getByRole('button', { name: /Vibe & service/ })
    .press('Enter');
  await expect(page.getByLabel('Rank by')).toHaveValue('Vibe & service');
  await expect(page.locator('#board')).toBeInViewport();
});

test('selecting an ingredient before the next frame leaves focus on the rankings', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: 0 });
  await openCounter(page);
  // A slow first paint must not move focus back to Noodles after Broth was chosen.
  await page.clock.pauseAt(60_000);
  await turn(page).press('Space');
  await parts(page).getByRole('button', { name: 'Broth' }).press('Enter');
  await page.clock.runFor(48);
  await expect(page.locator('#board')).toHaveText('Best broth');
  await expect(page.locator('#board')).toBeFocused();
});

test('the interactive ingredient poster survives a missing mesh', async ({ page }) => {
  await page.route('**/ramen/counter.bin', (route) => route.fulfill({ status: 404 }));
  await page.goto(route);
  await expect(dish(page)).toHaveAttribute('data-ready', 'frames');
  await expect(dish(page).locator('canvas')).toHaveCount(0);
  await expect(dish(page).locator('img').first()).toBeVisible();
  await toggle(page).click();
  await expect(dish(page).locator('img').last()).toHaveJSProperty('naturalWidth', 1380);
  await expect(dish(page).locator('img').last()).toBeVisible();
  await parts(page).getByRole('button', { name: 'Toppings' }).click();
  await expect(page.getByLabel('Rank by')).toHaveValue('Toppings');
  await expect(page.locator('.rank-row').first()).toContainText('Hanano Ramen');
});

async function bowlIsDrawing(page: Page) {
  return page.evaluate(async () => {
    const gl = document.querySelector<HTMLCanvasElement>('ramen-bowl canvas')!.getContext('webgl2')!;
    const draw = gl.drawElements;
    // Let the final pose land, then watch for another draw over five frames.
    await new Promise(requestAnimationFrame);
    let drew = false;
    gl.drawElements = (...args) => {
      drew = true;
      draw.apply(gl, args);
    };
    try {
      for (let i = 0; i < 5 && !drew; i++) await new Promise(requestAnimationFrame);
      return drew;
    } finally {
      gl.drawElements = draw;
    }
  });
}

test('a direct standings link defers the 3D bowl until it comes into view', async ({ page }) => {
  let meshes = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/ramen/counter.bin')) meshes++;
  });
  await page.goto(route + '#standings');
  await expect(page.locator('#board')).toBeInViewport();
  await expect(dish(page)).not.toBeInViewport();
  await page.locator('.atlas').scrollIntoViewIfNeeded();
  await expect(page.locator('.map-models canvas')).toBeVisible();
  expect(meshes).toBe(0);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(dish(page)).toHaveAttribute('data-ready', 'live', { timeout: 10000 });
  expect(meshes).toBe(1);
  await page.getByRole('link', { name: 'Standings', exact: true }).click();
  await expect(dish(page)).not.toBeInViewport();
  await expect(page.locator('#board')).toBeInViewport();
});

test('the idle bowl yields to the map and resumes when scrolled back into view', async ({ page }) => {
  await openCounter(page);
  const map = page.locator('.atlas');
  const surface = map.locator('.map-models canvas');
  const startedOffscreen = await page.evaluate(() => {
    const offscreen = document.querySelector('.atlas')!.getBoundingClientRect().top > innerHeight;
    const mounted = !!document.querySelector('.map-models canvas');
    const { bottom, height } = document.querySelector('ramen-bowl')!.getBoundingClientRect();
    window.scrollBy({ top: bottom - height / 3, behavior: 'instant' });
    return offscreen && mounted;
  });
  expect(startedOffscreen).toBe(false);
  await expect(dish(page)).toBeInViewport();
  await expect(dish(page)).not.toBeInViewport({ ratio: 0.5 });
  await expect(page.locator('#board')).toBeInViewport();
  await expect(page.locator('.steam path').first()).toHaveCSS('animation-play-state', 'paused');
  expect(await bowlIsDrawing(page)).toBe(false);
  // The map follows the list on narrow screens and sits beside it on wide ones.
  await map.scrollIntoViewIfNeeded();
  await expect(map).toBeInViewport();
  await expect(surface).toBeVisible();
  expect(await bowlIsDrawing(page)).toBe(false);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('.steam path').first()).toHaveCSS('animation-play-state', 'running');
  expect(await bowlIsDrawing(page)).toBe(true);
});

test('motion can reverse, pause and recover after a lost graphics context', async ({ page }) => {
  test.setTimeout(60_000);
  await openCounter(page);
  await toggle(page).click();
  await toggle(page).click();
  await expect.poll(() => cameraWidth(page)).toBeCloseTo(5.05);
  await expect(parts(page)).toHaveAttribute('inert');
  await page.getByRole('button', { name: 'Pause animation' }).click();
  await expect(page.locator('.steam path').first()).toHaveCSS('animation-play-state', 'paused');
  expect(await bowlIsDrawing(page)).toBe(false);
  const canvas = dish(page).locator('canvas');
  const context = await canvas.evaluateHandle(
    (el: HTMLCanvasElement) => el.getContext('webgl2')!.getExtension('WEBGL_lose_context')!,
  );
  await context.evaluate((ext) => ext.loseContext());
  await expect(dish(page)).toHaveAttribute('data-ready', 'frames');
  await toggle(page).click();
  await expect(dish(page).locator('img').last()).toBeVisible();
  await context.evaluate((ext) => ext.restoreContext());
  await expect(dish(page)).toHaveAttribute('data-ready', 'live', { timeout: 10000 });
  await expect(canvas).toHaveCount(1);
  await expect.poll(() => cameraWidth(page)).toBeCloseTo(7.5);
  await page.getByRole('button', { name: 'Play animation' }).click();
  await toggle(page).click();
  await expect.poll(() => cameraWidth(page)).toBeCloseTo(5.05);
});

test('navigating to ramen hydrates the server-rendered rankings in place', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/about/');
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Ramen' }).click();
  await expect(dish(page)).toHaveAttribute('data-ready', 'live', { timeout: 10000 });
  await expect(dish(page).locator('canvas')).toHaveCount(1);
  await expect(page.locator('.counter')).toHaveCount(1);
  await expect(page.getByLabel('Mapped bowl')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test.describe('static rankings', () => {
  test.use({ javaScriptEnabled: false });
  test('every visit is readable without pagination or scripts', async ({ page }) => {
    await page.goto(route);
    await expect(turn(page)).toBeHidden();
    await expect(dish(page).locator('img').first()).toBeVisible();
    const rows = page.locator('.plain-board details');
    await expect(rows).toHaveCount(13);
    const secondOrder = rows.filter({ hasText: 'Tonkotsu Kuro Buta' });
    await secondOrder.locator('summary').click();
    await expect(secondOrder).toContainText('$14.95');
    await expect(secondOrder.getByRole('link', { name: 'Restaurant website' })).toBeVisible();
  });
});
