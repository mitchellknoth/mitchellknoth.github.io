// Run from the repository root with node scripts/clay-walk/render.mjs (requires ffmpeg).
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { copyFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const frames = await mkdtemp(join(tmpdir(), 'clay-walk-'));
const browser = await chromium.launch({
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  const bundle = await build({
    entryPoints: ['scripts/clay-walk/scene.js'],
    bundle: true,
    write: false,
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  for (let i = 0; i < 144; i++) {
    const image = await page.evaluate(
      (phase) => window.renderFrame(phase),
      i / 144,
    );
    await writeFile(
      join(frames, String(i).padStart(3, '0') + '.jpg'),
      Buffer.from(image, 'base64'),
    );
  }
  execFileSync('ffmpeg', [
    '-loglevel',
    'error',
    '-y',
    '-framerate',
    '12',
    '-i',
    join(frames, '%03d.jpg'),
    '-c:v',
    'libx264',
    '-crf',
    '21',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    'public/film/clay-walk.mp4',
  ]);
  await copyFile(join(frames, '000.jpg'), 'public/film/clay-walk.jpg');
} finally {
  await browser.close();
  await rm(frames, { recursive: true, force: true });
}
