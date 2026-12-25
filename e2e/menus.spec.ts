import { expect, type Page, test } from '@playwright/test';
import { change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

/** Puts a pretend Xbox controller in the browser. */
async function plugIn(page: Page) {
  await page.addInitScript(() => {
    const pad = { index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    Object.assign(window, { pad });
    navigator.getGamepads = () => [pad] as unknown as Gamepad[];
  });
}
/** Down for a few pictures, up for a few, however slow the test computer draws. */
async function push(page: Page, button: number) {
  await page.evaluate(async (b) => {
    const frames = async (n: number) => {
      for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
    };
    const { buttons } = (window as any).pad;
    buttons[b].pressed = true;
    await frames(3);
    buttons[b].pressed = false;
    await frames(3);
  }, button);
}
const [A, B, RIGHT] = [0, 1, 15];

test('a controller press keeps the screen on', async ({ page }) => {
  await plugIn(page);
  // The test browser has no screen to keep on, so it gets a pretend lock.
  await page.addInitScript(() => {
    const locks: { released: boolean }[] = [];
    Object.assign(window, { locks });
    const request = async () => {
      const lock = { released: false, addEventListener() {}, async release() { lock.released = true; } };
      locks.push(lock);
      return lock;
    };
    Object.defineProperty(navigator, 'wakeLock', { value: { request } });
  });
  const held = () => page.evaluate(() => (window as any).locks.filter((l: { released: boolean }) => !l.released).length);
  await page.goto('?test');
  await expect(page.locator('.title')).toBeVisible();
  expect(await held()).toBe(0);
  await push(page, RIGHT);
  await expect.poll(held).toBe(1);
});

test('a whole visit with a controller only, found back after reloading', async ({ page }) => {
  const errors = collectErrors(page);
  await plugIn(page);
  await page.goto('?test');
  await expect(page.locator('.title')).toBeVisible();
  await push(page, A);
  await expect(page.locator('.characters')).toBeVisible();
  await push(page, A);
  await expect(page.locator('.wardrobe')).toBeVisible();
  while ((await page.locator('.wardrobe .selected').getAttribute('data-id')) !== 'done') await push(page, RIGHT);
  await push(page, A);
  await expect.poll(async () => (await world(page)).players.length).toBe(1);

  await change(page, (w, _, mine) => {
    w.deeds.harvest = 3;
    mine.coins = 12;
    w.villagers = [];
    Object.assign(w.players[0]!, { x: -1, z: -7, facing: Math.PI });
  });
  await push(page, A);
  await expect(page.locator('.ideas')).toBeVisible();
  await push(page, A);
  await expect.poll(async () => (await world(page)).ideas).toEqual(['sunflower']);
  await push(page, B);
  await expect(page.locator('.ideas')).toHaveCount(0);

  await change(page, (w) => void Object.assign(w.players[0]!, { x: 253.2, z: -0.3, facing: Math.PI }));
  await push(page, A);
  await expect(page.locator('.shop')).toBeVisible();
  await push(page, A);
  await expect.poll(async () => (await mine(page)).coins).toBe(7);
  await push(page, B);
  await push(page, 9);
  await expect(page.locator('.pause')).toBeVisible();
  const { avatars } = await world(page);

  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('.title img.photo')).toHaveCount(1);
  await push(page, A);
  await expect(page.locator('.characters canvas')).toHaveCount(1);
  await push(page, A);
  await expect.poll(async () => (await world(page)).players.length).toBe(1);
  const after = await world(page);
  expect(after).toMatchObject({ ideas: ['sunflower'], avatars });
  expect(await mine(page)).toMatchObject({ coins: 7, seeds: { sunflower: 1 } });
  expect(errors).toEqual([]);
});

test('player 2 leaves the shop with the shown key, changes that key, and it is remembered', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await press(page, 'Enter');
  await joinWithNewCharacter(page, 1);
  const shop = page.locator('.half[data-slot="1"] .shop');
  const visitShop = async () => {
    await change(page, (w) => {
      w.villagers = [];
      Object.assign(w.players.find((p) => p.slot === 1)!, { x: 253.2, z: -0.3, facing: Math.PI });
    });
    await press(page, 'Enter');
    await expect(shop).toBeVisible();
  };
  await visitShop();
  await expect(shop.locator('[data-id=back]')).toContainText('Right Shift');
  await press(page, 'ShiftRight');
  await expect(shop).toHaveCount(0);
  await visitShop();
  while ((await shop.locator('.selected').getAttribute('data-id')) !== 'back') await press(page, 'ArrowRight');
  await press(page, 'Enter');
  await expect(shop).toHaveCount(0);

  await press(page, 'Escape');
  await page.locator('.pause [data-id=controls]').click();
  await page.locator('[data-id="keysB:hop"]').click();
  await press(page, 'Backspace');
  await expect(page.locator('[data-id="keysB:hop"]')).toContainText('Backspace');
  await press(page, 'Escape');
  await expect(page.locator('.pause')).toBeVisible();
  await press(page, 'Escape');
  await visitShop();
  await expect(shop.locator('[data-id=back]')).toContainText('Backspace');
  await press(page, 'Backspace');
  await expect(shop).toHaveCount(0);
  await page.reload();
  await page.locator('.title [data-id=controls]').click();
  await expect(page.locator('[data-id="keysB:hop"]')).toContainText('Backspace');
  expect(errors).toEqual([]);
});

test('a second window says the village is already open', async ({ context, page }) => {
  await startVillage(page);
  const second = await context.newPage();
  await second.goto('?test');
  await expect(second.locator('.message-page')).toBeVisible();
  await expect(second.locator('.title')).toHaveCount(0);
});

test('without storage the game still plays and shows that it cannot save', async ({ page }) => {
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException('no storage here', 'SecurityError');
    };
  });
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await expect(page.locator('.not-saving')).toBeVisible();
});

test('parents can copy a village out and in again, and delete it', async ({ page }) => {
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (_w, _, mine) => void (mine.coins = 321));
  await press(page, 'Escape');
  while ((await page.locator('.pause .selected').getAttribute('data-id')) !== 'home') await press(page, 'd');
  await press(page, 'e');
  await expect(page.locator('.title')).toBeVisible();
  await page.locator('[data-id=parents]').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-id=download0]').click()]);
  const path = await download.path();
  await page.locator('[data-id=remove0]').click();
  await expect(page.locator('[data-id=remove0]')).toContainText('for ever');
  await page.locator('[data-id=remove0]').click();
  await expect(page.locator('[data-id=upload0]')).toBeVisible();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-id=upload1]').click()]);
  await chooser.setFiles(path);
  await expect(page.locator('[data-id=download1]')).toBeVisible();
  await page.locator('.names input').fill('Kim');
  await page.locator('.names input').press('Enter');
  await page.locator('[data-id=close]').click();
  await expect(page.locator('.title img.photo')).toHaveCount(1);
  await page.locator('[data-id="1"]').click();
  await expect(page.locator('.characters')).toContainText('Kim');
  expect(Object.values((await world(page)).packs)).toMatchObject([{ coins: 321 }]);
});

test('a basket with one of everything still fits: the menu scrolls along with the selection', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w, _, mine) => {
    for (const pile of Object.values(mine.basket)) pile.normal = 2;
    w.villagers = [];
    Object.assign(w.players[0]!, { x: -1.5, z: 2.2, facing: Math.PI });
  });
  await press(page, 'e');
  const menu = page.locator('.sell');
  await expect(menu).toBeVisible();
  for (let i = 0; i < 14 && (await menu.locator('.selected').getAttribute('data-id')) !== 'back'; i++) await press(page, 's');
  for (let i = 0; i < 7 && (await menu.locator('.selected').getAttribute('data-id')) !== 'back'; i++) await press(page, 'd');
  await expect(menu.locator('.selected')).toHaveAttribute('data-id', 'back');
  const [panel, back] = [(await menu.boundingBox())!, (await menu.locator('.selected').boundingBox())!];
  expect(panel.y).toBeGreaterThanOrEqual(0);
  expect(panel.y + panel.height).toBeLessThanOrEqual(720);
  expect(back.y + back.height).toBeLessThanOrEqual(panel.y + panel.height);
});
