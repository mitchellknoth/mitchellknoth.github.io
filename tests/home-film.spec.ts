import { expect, test } from '@playwright/test';

for (const theme of ['light', 'dark']) {
  test(`${theme} homepage film plays on demand and loops`, async ({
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
    await expect(film).toBeVisible();
    expect(
      await film.evaluate(
        (video: HTMLVideoElement) => video.paused && video.loop && video.controls,
      ),
    ).toBe(true);
    const posterBox = await film.boundingBox();
    await film.evaluate((video: HTMLVideoElement) => video.play());
    const aspect = await film.evaluate(
      (video: HTMLVideoElement) => video.videoWidth / video.videoHeight,
    );
    expect(aspect).toBeCloseTo(16 / 9, 3);
    expect(posterBox!.width / posterBox!.height).toBeCloseTo(aspect, 2);

    await expect
      .poll(() => film.evaluate((video: HTMLVideoElement) => video.currentTime))
      .toBeGreaterThan(0);
    await film.evaluate((video: HTMLVideoElement) => {
      video.currentTime = video.duration - 0.15;
    });
    await expect
      .poll(() => film.evaluate((video: HTMLVideoElement) => video.currentTime))
      .toBeLessThan(1);
    await film.evaluate((video: HTMLVideoElement) => {
      video.pause();
      video.currentTime = 0;
    });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: info.outputPath('homepage.png'),
      fullPage: true,
    });
  });
}
