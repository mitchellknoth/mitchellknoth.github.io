import { expect, test, type Page } from '@playwright/test';

async function openBoard(page: Page, route: string) {
  await page.goto(route + '#standings');
  await expect(page.locator('astro-island:not([ssr]) .ranking')).toBeVisible();
  await expect(page.locator('#board')).toBeInViewport();
}
async function overview(page: Page) {
  await page.getByRole('button', { name: 'US view' }).click();
  const atlas = page.locator('.atlas');
  await expect(atlas).toHaveAttribute('aria-busy', 'false');
  await expect(atlas).toHaveAttribute('data-zoom', '1.1');
  await expect(atlas).toHaveAttribute('data-longitude', '-98');
}

test('leaderboard handles tied leaders, missing scores and wide names', async ({ page }) => {
  await openBoard(page, '/dev/ramen/worst/');
  const rows = page.locator('.rank-row');
  await expect(rows).toHaveCount(12);
  await expect(rows.nth(0)).toHaveAccessibleName(/^Rank 01,/);
  await expect(rows.nth(1)).toHaveAccessibleName(/^Rank 01,/);
  await expect(rows.nth(2)).toHaveAccessibleName(/^Rank 03,/);
  await rows.first().click();
  await expect(page.locator('.score-detail:visible')).toContainText('N/A');
  await expect(page.locator('.score-detail:visible')).toContainText('Pending');
  await page.getByLabel('Rank by').selectOption('Broth');
  await expect(rows.first()).toHaveAccessibleName(/9\.0 \/ 10\. Broth scorecard$/);
  await page.addStyleTag({ content: ':root { font-size: 200% !important }' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a mapped bowl opens its scorecard across standings pages', async ({ page }) => {
  await openBoard(page, '/dev/ramen/large/');
  const rows = page.locator('.rank-row');
  await expect(rows).toHaveCount(12);
  await page.getByLabel('Mapped bowl').selectOption('sample-996');
  await page.getByRole('button', {name:'View scorecard'}).click();
  await expect(page.locator('#score-sample-996')).toBeFocused();
  await expect(page.locator('#detail-sample-996')).toBeVisible();
  expect(await rows.count()).toBeLessThanOrEqual(12);
  await overview(page);
  const illinois = page.locator('.atlas-pin[aria-label$="Arlington Heights, Illinois"]');
  const tokyo = page.locator('.atlas-pin[aria-label$="Tokyo, Japan"]');
  await expect(illinois).toBeVisible();
  // Tokyo is 89° from the US overview, but 91° from Arlington Heights.
  await expect(tokyo).toBeVisible();
  await page.getByLabel('Mapped bowl').selectOption('sample-0');
  await expect(illinois).toBeVisible();
  await expect(tokyo).toHaveCount(1);
  await expect(tokyo).toBeHidden();

  await page.getByLabel('Mapped bowl').selectOption('sample-1');
  await expect(tokyo).toBeVisible();
  await expect(illinois).toHaveCount(1);
  await expect(illinois).toBeHidden();
});

test('empty visit collection leaves a readable empty state', async ({page}) => {
  await openBoard(page, '/dev/ramen/empty/');
  await expect(page.getByText('The first bowl is still to come.')).toBeVisible();
  await expect(page.locator('.atlas')).toHaveCount(0);
});

test('map pin and zoom controls work with the keyboard', async ({page}) => {
  await openBoard(page, '/extras/ramen/');
  const map = page.locator('.atlas[data-measured]');
  await overview(page);
  const initial = await map.getAttribute('data-zoom');
  await page.getByRole('button', {name:'Zoom in around selected bowl'}).click();
  await expect(map).not.toHaveAttribute('data-zoom', initial!);
  await overview(page);
  await expect(map).toHaveAttribute('data-zoom', initial!);
  await page.locator('.atlas-pin:visible').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.rank-row:focus')).toHaveAttribute('aria-expanded','true');
});

test('the standings overlay can be folded and a pin brings it back', async ({page}) => {
  await openBoard(page, '/dev/ramen/worst/');
  await expect(page.locator('.atlas')).toHaveAttribute('data-measured', 'true');
  await page.getByRole('button', {name:'Hide standings'}).click();
  await expect(page.locator('.ranking')).toBeHidden();
  const plate = page.locator('.atlas');
  await overview(page);
  const before = await plate.getAttribute('data-longitude');
  await page.locator('.atlas').focus();
  await page.keyboard.press('ArrowRight');
  await expect(plate).not.toHaveAttribute('data-longitude',before!);
  await overview(page);
  await page.locator('.atlas-pin:visible').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.ranking')).toBeVisible();
  await expect(page.locator('.rank-row:focus')).toHaveAttribute('aria-expanded','true');
});

test('the bowl and pins keep working when WebGL is unavailable', async ({page}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(target, canvas, args) {
        return args[0] === 'webgl2' ? null : Reflect.apply(target, canvas, args);
      },
    });
  });
  await page.goto('/extras/ramen/');
  await expect(page.locator('ramen-bowl')).toHaveAttribute('data-ready','frames');
  await overview(page);
  await page.getByRole('button',{name:'Pause animation'}).click();
  await expect(page.getByRole('button',{name:'Play animation'})).toBeVisible();
  await page.locator('.atlas-pin:visible').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.rank-row:focus')).toHaveAttribute('aria-expanded','true');
});

test('the two Aurora bowls have separate scorecards and visit prices', async ({ page }) => {
  await openBoard(page, '/extras/ramen/');
  await page.getByLabel('Rank by').selectOption('Vibe & service');
  for (const [bowl, price] of [['Tonkotsu Premium', '$18.95'], ['Tonkotsu Kuro Buta', '$14.95']]) {
    const row = page.getByRole('button', { name: new RegExp('Strings Ramen, ' + bowl) });
    await row.click();
    const detail = page.locator('.score-detail:visible');
    await expect(detail).toContainText(price);
    await expect(detail.getByRole('link', { name: 'Restaurant website' })).toHaveAttribute('href', 'https://www.ramenstrings.com');
    await expect(detail.getByText('Vibe & service')).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('expanded standings preserve sorting, page and scorecard', async ({ page }) => {
  await openBoard(page, '/extras/ramen/');
  await page.getByLabel('Rank by').selectOption('Broth');
  await page.getByRole('button', { name: 'Next' }).click();
  const row = page.locator('.rank-row').first();
  await row.click();
  const id = await row.getAttribute('id');
  await page.getByRole('button', { name: 'Expand standings' }).click();
  await expect(page.locator('.bowl-map')).toBeHidden();
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'Compact standings' }).click();
  await expect(page.locator('.bowl-map')).toBeVisible();
  await expect(row).toHaveAttribute('id', id!);
  await expect(page.getByLabel('Rank by')).toHaveValue('Broth');
});

test('pin focus fits neighboring shops and isolates distant visits', async ({ page }) => {
  await openBoard(page, '/extras/ramen/');
  const atlas = page.locator('.atlas');
  await expect(page.locator('.map-boundaries')).toHaveAttribute('data-ready', 'true');
  await page.getByLabel('Mapped bowl').selectOption('kc-black');
  await overview(page);
  await page.getByRole('button', {
    name: '2 shops within 100 miles of KC Craft Ramen, Overland Park, Kansas', exact: true,
  }).click();
  await expect(atlas).toHaveAttribute('aria-busy', 'false');
  const clusterZoom = Number(await atlas.getAttribute('data-zoom'));
  expect(clusterZoom).toBeGreaterThan(2);
  const bounds = (await atlas.boundingBox())!;
  const neighbor = (await page.getByRole('button', { name: 'JINYA Ramen Bar, Overland Park, Kansas' }).boundingBox())!;
  expect(neighbor.x).toBeGreaterThan(bounds.x);
  expect(neighbor.y).toBeGreaterThan(bounds.y);
  expect(neighbor.x + neighbor.width).toBeLessThan(bounds.x + bounds.width);
  expect(neighbor.y + neighbor.height).toBeLessThan(bounds.y + bounds.height);
  await page.getByLabel('Mapped bowl').selectOption('hinodeya-union-square');
  await expect(atlas).toHaveAttribute('aria-busy', 'false');
  expect(Number(await atlas.getAttribute('data-zoom'))).toBeGreaterThan(clusterZoom);
  const links = page.locator('.atlas-caption');
  await expect(links.getByRole('link', {name:'Google Maps'})).toHaveAttribute('href', /query_place_id=ChIJ84iU6DOBhYARHXonh3NuCNo/);
  await expect(links.getByRole('link', {name:'Restaurant website'})).toHaveAttribute('href', 'https://hinodeyaramen.com/union-square');
});

test('street map is opt-in and preserves the globe and standings', async ({page}) => {
  const requests: string[] = [];
  await page.route('https://maps.google.com/maps?**', async route => {
    requests.push(route.request().url());
    await route.fulfill({contentType:'text/html', body:'<main>Restaurant map</main>'});
  });
  await openBoard(page, '/extras/ramen/');
  await page.getByLabel('Rank by').selectOption('Broth');
  const row = page.locator('#score-kc-black');
  await row.click();
  const atlas = page.locator('.atlas');
  await atlas.focus();
  await page.keyboard.press('ArrowRight');
  const longitude = await atlas.getAttribute('data-longitude');
  const zoom = await atlas.getAttribute('data-zoom');
  expect(requests).toEqual([]);
  await page.getByRole('button', {name:'Street map', exact:true}).click();
  await expect(page.frameLocator('.street-map iframe').getByRole('main')).toBeVisible();
  expect(requests[0]).toContain('cid=11327065549101674243');
  await page.getByRole('button', {name:'Back to globe'}).click();
  await expect(page.locator('.street-map iframe')).toHaveCount(0);
  await expect(atlas).toHaveAttribute('data-zoom', zoom!);
  await expect(atlas).toHaveAttribute('data-longitude', longitude!);
  await expect(page.getByLabel('Mapped bowl')).toHaveValue('kc-black');
  await expect(page.getByLabel('Rank by')).toHaveValue('Broth');
  await expect(row).toHaveAttribute('aria-expanded','true');
});

test('clicking Hinodeya frames the California coast and names the region', async ({ page }) => {
  await openBoard(page, '/extras/ramen/');
  await overview(page);
  const pin = page.getByRole('button', {
    name: '1 shop, Hinodeya Ramen & Bar, Union Square, San Francisco, California', exact: true,
  });
  await pin.click({ position: { x: 20, y: 3 } });
  await expect(page.locator('.atlas .pin-name')).toContainText('San Francisco, California');
  for (const name of ['California', 'Pacific Ocean']) {
    await expect(page.locator('.region-label').filter({hasText:new RegExp('^'+name+'$')})).toBeVisible();
  }
  await expect(page.locator('.atlas .region-label').filter({hasText:'California'})).toBeInViewport();
});
