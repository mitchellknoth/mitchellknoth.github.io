import { expect, test } from '@playwright/test';

for (const theme of ['light', 'dark']) {
  test(`${theme} homepage film autoplays muted and loops`, async ({
    page,
  }, info) => {
    await page.addInitScript(
      (value) => localStorage.setItem('theme', value),
      theme,
    );
    await page.route('**/agent/health', (route) =>
      route.fulfill({ json: { state: 'online' } }),
    );
    await page.goto('/');
    const film = page.locator('video');
    await film.scrollIntoViewIfNeeded();
    await expect(film).toBeVisible();
    expect(
      await film.evaluate(
        (video: HTMLVideoElement) => video.muted && video.playsInline && video.loop && video.controls,
      ),
    ).toBe(true);
    const posterBox = await film.boundingBox();
    await expect
      .poll(() => film.evaluate((video: HTMLVideoElement) => video.currentTime))
      .toBeGreaterThan(0.1);
    const aspect = await film.evaluate(
      (video: HTMLVideoElement) => video.videoWidth / video.videoHeight,
    );
    expect(aspect).toBeCloseTo(16 / 9, 3);
    expect(posterBox!.width / posterBox!.height).toBeCloseTo(aspect, 2);

    await film.evaluate((video: HTMLVideoElement) => {
      video.currentTime = video.duration - 0.15;
    });
    await expect
      .poll(() => film.evaluate((video: HTMLVideoElement) => video.currentTime))
      .toBeLessThan(1);
    await expect(film).toHaveJSProperty('paused', false);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: info.outputPath('homepage.png'),
      fullPage: true,
    });
  });
}

test('reduced motion leaves the film ready for manual playback', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const film = page.locator('video');
  await film.scrollIntoViewIfNeeded();
  await expect(film).toHaveJSProperty('autoplay', false);
  await expect(film).toHaveJSProperty('paused', true);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => film.evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(0.1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(film).toHaveJSProperty('paused', true);
});

test('the film waits for its chapter, pauses away from it and respects a reader pause', async ({ page }) => {
  const downloads: string[] = [];
  page.on('request', request => {
    if (request.url().endsWith('.mp4')) downloads.push(request.url());
  });
  await page.goto('/');
  await page.waitForFunction(() => !document.querySelector('[data-agent-island][data-state="loading"]'));
  const film = page.locator('video');
  await expect(film).not.toBeInViewport();
  expect(downloads).toEqual([]);
  await film.scrollIntoViewIfNeeded();
  await expect.poll(() => film.evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(.1);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(film).toHaveJSProperty('paused', true);
  await film.scrollIntoViewIfNeeded();
  await expect(film).toHaveJSProperty('paused', false);
  await film.evaluate((video: HTMLVideoElement) => video.pause());
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await expect(film).toHaveJSProperty('autoplay', false);
  await film.scrollIntoViewIfNeeded();
  await expect(film).toBeInViewport();
  await expect(film).toHaveJSProperty('paused', true);
});
