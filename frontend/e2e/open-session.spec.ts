import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from '@playwright/test';
import { DATABASE } from '../playwright.config';

/** Stores a session directly, because capturing a page needs Docker. */
function storeSession(html: string): string {
  const id = randomUUID();
  const db = new DatabaseSync(DATABASE);
  db.prepare('INSERT INTO sessions (id, original_url, html_snapshot) VALUES (?, ?, ?)').run(
    id,
    'https://example.com/',
    html,
  );
  db.close();
  return id;
}

test('opens a stored session and shows its snapshot', async ({ page }) => {
  const id = storeSession('<!doctype html><title>Stored</title><p>A stored page</p>');
  await page.goto(`/annotate/${id}`);
  await expect(page.frameLocator('iframe').getByText('A stored page')).toBeVisible();
});
