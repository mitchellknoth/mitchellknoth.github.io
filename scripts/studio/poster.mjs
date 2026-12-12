// Run against a local preview. Capture the exact first draw before WebGL discards the backbuffer.
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const url = process.argv[2] ?? 'http://127.0.0.1:4321/';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1200 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  await page.route(/\/studio\/(desk\.bin|shadow\.webp|plastic\.webp)$/, route => {
    const asset = new URL(route.request().url()).pathname;
    return route.fulfill({ path: resolve('public', '.' + asset) });
  });
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const draw = gl.drawElements;
    gl.drawElements = function (...args) {
      draw.apply(this, args);
      if (this.canvas.closest('knoth-desk') && this.drawingBufferWidth === 1440) {
        window.deskPoster = this.canvas.toDataURL('image/webp', .94);
      }
    };
  });
  await page.goto(url);
  const sizing = await page.addStyleTag({ content: 'knoth-desk {position:fixed!important;inset:0!important;width:1440px!important;height:1200px!important;}' });
  await page.waitForFunction(() => window.deskPoster?.startsWith('data:image/webp;'));
  const image = await page.evaluate(() => window.deskPoster.split(',')[1]);
  await writeFile('public/studio/desk.webp', Buffer.from(image, 'base64'));

  // Share the same font files, monogram, artwork and theme as Home. Leave out the interactive cues.
  await sizing.evaluate(style => style.remove());
  await page.setViewportSize({ width: 1200, height: 630 });
  await page.evaluate(async () => {
    const intro = document.querySelector('.hero-intro');
    intro.querySelector('.hometown').replaceWith(document.querySelector('[data-site="brand"] svg'));
    intro.querySelector('p').textContent = 'Cloud Software Engineer';
    const poster = document.querySelector('.desk-print');
    poster.src = window.deskPoster;
    await poster.decode();
    await document.fonts.ready;
  });
  await page.addStyleTag({ content: `
    .site-header, .hero-actions, .chapter, footer, [data-start], knoth-desk canvas, astro-dev-toolbar { display: none !important; }
    .desk-print { visibility: visible !important; }
    main > .studio[aria-labelledby="name"] { height: 630px; padding: 0; grid-template-columns: 41% 59%; }
    .hero-intro > svg { width: 76px; height: auto; }
    #name { font-size: 142px; margin-block: 40px 32px; }
    #name + p { font-size: 30px; font-weight: 500; letter-spacing: -.04em; }
  ` });
  await page.screenshot({ path: 'public/social-card.png' });
} finally {
  await browser.close();
}
