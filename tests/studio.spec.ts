import { expect, test, type Page } from '@playwright/test';

const desk = (page: Page) => page.locator('knoth-desk');
const start = (page: Page) => page.getByRole('button', { name: 'Open Mitch’s desktop' });
const apps = (page: Page) => page.getByRole('navigation', { name: 'Computer shortcuts' });
const poster = (page: Page) => desk(page).locator('img');

// Inspect the real GPU uniforms. A pointer event alone would also pass with a still image in the scene.
async function camera(page: Page) {
  return desk(page).locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2')!;
    const program = gl.getParameter(gl.CURRENT_PROGRAM);
    const read = (name: string) => gl.getUniform(program, gl.getUniformLocation(program, name)!);
    return { rotation: read('camera')[8] as number, icon: read('reveal') as number, error: gl.getError() };
  });
}

async function capture(page: Page, name: string) {
  const folder = process.env.STUDIO_CAPTURE_DIR;
  if (!folder) return;
  await page.locator('.desk-note').evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished)));
  await page.screenshot({ path: `${folder}/${page.viewportSize()!.width}-${name}.png` });
}

for (const theme of ['light', 'dark'] as const) {
  test(`${theme} desk previews a link, turns with a drag, and opens on click`, async ({ page }) => {
    // Software WebGL can take over 30s for the full gesture sequence on a shared runner.
    // Keep the shorter assertion timeouts for every individual response.
    test.setTimeout(60_000);
    await page.emulateMedia({ colorScheme: theme });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await expect(desk(page)).toHaveAttribute('data-scene', 'live', { timeout: 10000 });
    await expect(poster(page)).toHaveJSProperty('naturalWidth', 1440);
    await expect(poster(page)).toBeHidden();
    await capture(page, theme);

    const rest = await camera(page);
    expect(rest.error).toBe(0);
    expect(rest.icon).toBe(0);
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Ramen' }).hover();
    await expect.poll(async () => (await camera(page)).icon).toBe(1);
    await capture(page, theme + '-ramen');

    const box = (await start(page).boundingBox())!;
    const y = box.y + box.height * .48;
    await page.mouse.move(box.x + box.width * .34, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * .63, y, { steps: 5 });
    await expect.poll(async () => Math.abs((await camera(page)).rotation - rest.rotation)).toBeGreaterThan(.1);
    await expect.poll(async () => (await camera(page)).icon).toBe(0);
    await capture(page, theme + '-turn');
    await page.mouse.up();
    await expect(start(page)).toHaveAttribute('aria-expanded', 'false');

    await start(page).click();
    await expect(apps(page)).toBeVisible();
    await expect.poll(async () => (await camera(page)).rotation).toBeCloseTo(0, 3);
    await expect(page.locator('#desktop')).toHaveCSS('opacity', '1');
    await expect(desk(page).locator('.desk-note')).toHaveCSS('opacity', '0');
    // The case can still have momentum after the zoom. Once it is out of view,
    // the renderer should go idle even if there are several more browser frames.
    const draws = await desk(page).locator('canvas').evaluate(async (canvas: HTMLCanvasElement) => {
      const gl = canvas.getContext('webgl2')!;
      const draw = gl.drawElements;
      let count = 0;
      gl.drawElements = (...args) => { count++; draw.apply(gl, args); };
      try {
        for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
        return count;
      } finally {
        gl.drawElements = draw;
      }
    });
    expect(draws).toBeLessThanOrEqual(1);
    await expect(page.getByRole('button', { name: 'Close', exact: true })).toBeFocused();
    await expect(apps(page).getByRole('link')).toHaveCount(5);
    const targets = await apps(page).locator('[data-slot="button"]').evaluateAll(items => items.map(item => {
      const { width, height } = item.getBoundingClientRect();
      return { width, height };
    }));
    expect(targets).toHaveLength(6);
    for (const bounds of targets) {
      expect(bounds.width).toBeGreaterThanOrEqual(44);
      expect(bounds.height).toBeGreaterThanOrEqual(44);
    }
    await capture(page, theme + '-open');
    await page.keyboard.press('Escape');
    await expect(start(page)).toBeFocused();
    await expect(apps(page)).toBeHidden();
    expect((await camera(page)).error).toBe(0);
  });
}

test('Escape interrupts the camera immediately and a restored context only mounts once', async ({ page }) => {
  await page.goto('/');
  await expect(desk(page)).toHaveAttribute('data-scene', 'live', { timeout: 10000 });
  const opening = await start(page).evaluate(button => {
    button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    const screen = getComputedStyle(document.querySelector('#desktop')!);
    return { focused: document.activeElement?.hasAttribute('data-close'), opacity: screen.opacity, pointer: screen.pointerEvents };
  });
  expect(opening).toEqual({ focused: true, opacity: '0', pointer: 'none' });
  await page.keyboard.press('Escape');
  await expect(start(page)).toBeFocused();
  const oldCanvas = await desk(page).locator('canvas').elementHandle();
  // Keep the extension handle. Once the context has been lost, getExtension itself returns null.
  const context = await oldCanvas!.evaluateHandle((canvas: HTMLCanvasElement) =>
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!);
  await context.evaluate(ext => ext.loseContext());
  await expect(poster(page)).toBeVisible();
  await start(page).press('Enter');
  await expect(apps(page)).toBeVisible();
  await context.evaluate(ext => ext.restoreContext());
  await expect(desk(page)).toHaveAttribute('data-scene', 'live', { timeout: 10000 });
  await expect(desk(page).locator('canvas')).toHaveCount(1);
  expect(await oldCanvas!.evaluate(canvas => canvas.isConnected)).toBe(false);
  expect((await camera(page)).rotation).toBeCloseTo(0, 3);
});

test('without WebGL, keyboard users can play, replay and return to the opening control', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply: (target, canvas, args) => args[0] === 'webgl2' ? null : Reflect.apply(target, canvas, args),
    });
  });
  await page.goto('/');
  await expect(poster(page)).toBeVisible();
  await expect(poster(page)).toHaveJSProperty('naturalWidth', 1440);
  await start(page).press('Enter');
  const close = desk(page).getByRole('button', { name: 'Close' });
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(apps(page).getByRole('link', { name: 'Work' })).toBeFocused();
  const arcade = apps(page).getByRole('button', { name: 'Arcade' });
  await arcade.press('Enter');
  const game = page.getByRole('group', { name: 'Memory game' });
  const tiles = game.getByRole('button');
  await expect(tiles).toHaveCount(8);
  await expect(tiles.first()).toBeFocused();
  await tiles.first().press('Space');
  const first = await tiles.first().getAttribute('data-tile');
  await game.locator(`[data-tile]:not([data-tile="${first}"])`).first().press('Enter');
  await expect(game.getByRole('button', { name: /face down/ })).toHaveCount(8);
  for (const name of ['Ramen', 'Work', 'Arcade', 'Writing']) {
    const pair = game.locator(`[data-tile="${name}"]`);
    await pair.first().press('Enter');
    await expect(pair.first()).toHaveAccessibleName(new RegExp(name));
    await pair.last().press('Enter');
  }
  await expect(desk(page).getByRole('status')).toHaveText('All pairs in 5 moves!');
  const retry = desk(page).getByRole('button', { name: 'Play again' });
  await expect(retry).toBeFocused();
  await retry.press('Enter');
  await expect(game.getByRole('button', { name: /face down/ })).toHaveCount(8);
  await page.keyboard.press('Escape');
  await expect(arcade).toBeFocused();
  await expect(close).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(start(page)).toBeFocused();
});

test('the same disk travels to a case, then Back restores the shelf', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Explore my work' }).click();
  const shelf = page.locator('#work');
  await expect.poll(async () => Math.abs((await shelf.boundingBox())!.y)).toBeLessThan(2);
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'smooth');
  await page.keyboard.press('Tab');
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
  const disk = page.locator('[data-project="oakline"] img');
  const name = () => disk.evaluate((image) => getComputedStyle(image).viewTransitionName);
  expect(await name()).toBe('disk-oakline');
  await page.locator('.project').first().click();
  await expect(page).toHaveURL(/\/work\/oakline\/$/);
  await expect(page.locator('article h1')).toContainText('Oakline');
  expect(await name()).toBe('disk-oakline');
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  await expect(shelf).toBeVisible();
  await expect.poll(async () => Math.abs((await shelf.boundingBox())!.y)).toBeLessThan(2);
  await page.getByRole('link', { name: 'Back to top' }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(desk(page).locator('canvas')).toHaveCount(1);
});

test('touch with reduced motion opens immediately and the film remains manual', async ({ browser, page }) => {
  const touch = await browser.newPage({
    baseURL: test.info().project.use.baseURL, viewport: page.viewportSize()!, hasTouch: true, reducedMotion: 'reduce',
  });
  try {
    await touch.goto('/');
    await start(touch).tap();
    await expect(apps(touch)).toBeVisible();
    await apps(touch).getByRole('link', { name: 'Film' }).tap();
    await expect(touch.locator('video')).toBeInViewport();
    await expect(touch.locator('video')).toHaveJSProperty('paused', true);
    await expect(apps(touch)).toBeHidden();
  } finally {
    await touch.close();
  }
});

test('the name, header and shortcuts fit at twice the text size', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await page.evaluate(() => document.fonts.ready);
  const geometry = await page.evaluate(() => {
    const box = (name: string) => document.querySelector(name)!.getBoundingClientRect();
    const brand = box('[data-site="brand"]'), action = box('[data-site="contact"]');
    const heading = box('h1 span'), computer = box('knoth-desk');
    return {
      fits: document.documentElement.scrollWidth <= innerWidth,
      header: brand.right <= action.left || brand.bottom <= action.top,
      name: heading.right <= computer.left || heading.bottom <= computer.top,
    };
  });
  expect(geometry).toEqual({ fits: true, header: true, name: true });
  await start(page).press('Enter');
  const screen = (await page.locator('#desktop').boundingBox())!;
  for (const shortcut of await apps(page).locator('[data-slot="button"]').all()) {
    const r = (await shortcut.boundingBox())!;
    expect(r.x).toBeGreaterThanOrEqual(screen.x);
    expect(r.x + r.width).toBeLessThanOrEqual(screen.x + screen.width);
    expect(r.y + r.height).toBeLessThanOrEqual(screen.y + screen.height);
    expect(await shortcut.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});

test('the résumé action fits at twice the text size', async ({ page }) => {
  await page.goto('/resume/');
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('a[download]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('data saver keeps the shortcuts and skips the mesh and both textures', async ({ page }) => {
  const transfers: string[] = [];
  page.on('request', r => {
    const url = new URL(r.url());
    if (/^\/studio\/(desk\.bin|plastic\.webp|shadow\.webp)$/.test(url.pathname)) transfers.push(url.pathname);
  });
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  await page.goto('/');
  await expect(poster(page)).toBeVisible();
  await start(page).click();
  await expect(apps(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(poster(page)).toBeVisible();
  await expect(desk(page).locator('canvas')).toHaveCount(0);
  expect(transfers).toEqual([]);
});

test.describe('static fallback', () => {
  test.use({ javaScriptEnabled: false });
  test('with scripting disabled the poster, projects and regular navigation are available', async ({ page }) => {
    await page.goto('/');
    await expect(poster(page)).toBeVisible();
    await expect(poster(page)).toHaveJSProperty('naturalWidth', 1440);
    await expect(start(page)).toBeHidden();
    await expect(page.locator('#theme-toggle')).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Primary' }).getByRole('link')).toHaveCount(4);
    await page.getByRole('link', { name: 'Explore my work' }).click();
    await expect(page.locator('#work')).toBeInViewport();
    await expect(page.locator('.project a')).toHaveCount(3);
  });
});
