import { expect, test, type Page } from '@playwright/test';

async function openBoard(page: Page, route: string) {
  await page.goto(route);
  await expect(page.locator('astro-island:not([ssr]) .ranking')).toBeVisible();
}


test('leaderboard handles tied leaders, missing scores and wide names', async ({ page }) => {
  await openBoard(page, '/dev/ramen/worst/');
  const rows = page.locator('.rank-row');
  await expect(rows).toHaveCount(12);
  await expect(rows.nth(0)).toHaveAccessibleName(/^Rank 1,/);
  await expect(rows.nth(1)).toHaveAccessibleName(/^Rank 1,/);
  await expect(rows.nth(2)).toHaveAccessibleName(/^Rank 3,/);
  await rows.first().click();
  await expect(page.locator('.score-detail:visible')).toContainText('N/A');
  await expect(page.locator('.score-detail:visible')).toContainText('Pending');
  await page.getByLabel('Rank by').selectOption('Broth');
  await expect(rows.first()).toHaveAccessibleName(/Broth 9/);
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
  await page.getByRole('button', {name:'US view'}).click();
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
  await page.getByRole('button',{name:'US view'}).click();
  const initial = await map.getAttribute('data-zoom');
  await page.getByRole('button', {name:'Zoom in around selected bowl'}).click();
  await expect(map).not.toHaveAttribute('data-zoom', initial!);
  await page.getByRole('button', {name:'US view'}).click();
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
  await page.getByRole('button',{name:'US view'}).click();
  const before = await plate.getAttribute('data-longitude');
  await page.locator('.atlas').focus();
  await page.keyboard.press('ArrowRight');
  await expect(plate).not.toHaveAttribute('data-longitude',before!);
  await page.getByRole('button',{name:'US view'}).click();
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
  await openBoard(page, '/extras/ramen/');
  await expect(page.locator('ramen-bowl')).toHaveAttribute('data-ready','frames');
  await page.getByRole('button',{name:'US view'}).click();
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
    await expect(detail.getByRole('link')).toHaveAttribute('href', 'https://www.ramenstrings.com');
    await expect(detail.getByText('Vibe & service')).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
