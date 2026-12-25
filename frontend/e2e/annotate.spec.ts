import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { expect, type Page, test } from '@playwright/test';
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

type Point = [x: number, y: number];

/** Playwright's own mouse hangs while dragging over a frame that can't run scripts. */
async function drag(page: Page, from: Point, to: Point) {
  const client = await page.context().newCDPSession(page);
  const send = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', [x, y]: Point, buttons = 1) =>
    client.send('Input.dispatchMouseEvent', { type, x, y, buttons, button: 'left', clickCount: 1 });
  await send('mousePressed', from);
  await send('mouseMoved', [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]);
  await send('mouseMoved', to);
  await send('mouseReleased', to, 0);
  await client.detach();
}

async function openPost(page: Page) {
  const id = storeSession('<!doctype html><title>Post</title><p>The quick brown fox jumps over the lazy dog</p>');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/annotate/${id}`);
  const text = page.frameLocator('iframe').getByText('The quick');
  await expect(text).toBeVisible();
  const { x, y, height } = (await text.boundingBox())!;
  return { selectText: () => drag(page, [x + 1, y + height / 2], [x + 150, y + height / 2]) };
}

test('offers highlight colours beside the page, not over it', async ({ page }) => {
  const { selectText } = await openPost(page);
  await selectText();
  const popup = page.getByRole('group', { name: 'Highlight the selected text' });
  await expect(popup).toBeVisible();
  const [popupBox, pageBox] = [(await popup.boundingBox())!, (await page.locator('iframe').boundingBox())!];
  expect(popupBox.x).toBeGreaterThanOrEqual(pageBox.x + pageBox.width);
  await expect(page.getByRole('button', { name: 'Save' })).toBeDisabled();

  await page.keyboard.press('Escape');
  await expect(popup).toBeHidden();

  // Released below the page
  const { x, y } = (await page.frameLocator('iframe').getByText('The quick').boundingBox())!;
  await drag(page, [x + 1, y + 5], [x + 150, 895]);
  await expect(popup).toBeVisible();
});

test('keeps a highlight and a drawing after saving and reloading', async ({ page }) => {
  const { selectText } = await openPost(page);
  await selectText();
  await page.getByRole('button', { name: 'Highlight pink' }).click();
  await page.keyboard.press('4');
  await drag(page, [400, 300], [700, 500]);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved')).toBeVisible();

  await page.reload();
  await expect(page.frameLocator('iframe').getByText('The quick')).toBeVisible();
  const highlighted = () =>
    page.evaluate(() => {
      const win = document.querySelector('iframe')!.contentWindow as Window & typeof globalThis;
      return [...(win.CSS.highlights.get('hl-pink') ?? [])].map(String).join();
    });
  await expect.poll(highlighted).toMatch(/quick/);

  // Erasing the box is a change, so it is there and where it was drawn
  await page.keyboard.press('6');
  await page.mouse.click(400, 400);
  await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled();
});

test('keeps the drawing canvas on the page when the window changes', async ({ page }) => {
  await openPost(page);
  for (const width of [1800, 1000, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(async () => {
        const [canvas, sheet] = [page.locator('.drawing'), page.locator('iframe')];
        const [a, b] = [(await canvas.boundingBox())!, (await sheet.boundingBox())!];
        return [a.x - b.x, a.y - b.y, a.width - b.width];
      })
      .toEqual([0, 0, 0]);
  }
});
