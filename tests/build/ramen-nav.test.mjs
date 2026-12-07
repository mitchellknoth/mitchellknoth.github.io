import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

test('every built page except Ramen includes Ramen in primary navigation', () => {
  const pages = readdirSync('dist', { recursive: true }).filter((file) =>
    file.endsWith('.html'),
  );
  assert.ok(pages.includes('extras/ramen/index.html'));
  for (const page of pages) {
    const html = readFileSync(join('dist', page), 'utf8');
    const nav = html.match(
      /<nav\b[^>]*aria-label="Primary"[^>]*>([\s\S]*?)<\/nav>/,
    )?.[1];
    assert.ok(nav, page);
    assert.equal(
      nav.includes('href="/extras/ramen/"'),
      page !== 'extras/ramen/index.html',
      page,
    );
  }
});
