import { expect, type Page, test } from '@playwright/test';
import { advance, change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

const choose = async (page: Page, menu: string, id: string) => {
  const selected = () => page.locator(`${menu} .selected`).getAttribute('data-id');
  for (const key of ['a', 'a', 'a', 'a']) await press(page, key);
  for (let i = 0; i < 8 && (await selected()) !== id; i++) await press(page, 'd');
  await press(page, 'e');
};

test('buy a flower, plant and pick it, then earn a star at school', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w, _, mine) => {
    const [first] = w.villagers;
    w.villagers = (['florist', 'teacher'] as const).map((id, i) => ({ ...first!, id, x: 10 + i, z: 14, waitTicks: 1e6, seat: null }));
    w.ideas.push('sunflower', 'strawberry', 'flowerShop', 'sprinkler', 'bakery', 'school');
    mine.coins = 50;
    Object.assign(w.players[0]!, { x: 20.4, z: -6, facing: Math.PI, held: 'carrot' });
  });
  // Through the door, to the counter, and out over the mat.
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeGreaterThan(300);
  await change(page, (w) => Object.assign(w.players[0]!, { x: 318.2, z: -0.3, facing: Math.PI }));
  await press(page, 'e');
  await expect(page.locator('.flower-shop')).toBeVisible();
  await press(page, 'e');
  await expect.poll(async () => (await mine(page)).flowerSeeds.redFlower).toBe(1);
  await press(page, 'Space');
  await expect(page.locator('.flower-shop')).toHaveCount(0);

  await change(page, (w) => Object.assign(w.players[0]!, { x: 4, z: 19, facing: 0 }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).flowers.length).toBe(1);
  await change(page, (w) => void (w.clock = 6 * 500 - 2));
  await advance(page, 5);
  await expect.poll(async () => (await world(page)).flowers[0]!.bloom).toBe(true);
  await change(page, (w) => void (w.players[0]!.held = 'carrot'));
  await press(page, 'e');
  await expect.poll(async () => (await mine(page)).picked.redFlower).toBe(1);

  await change(page, (w) => Object.assign(w.players[0]!, { x: -19, z: -7.6, facing: Math.PI }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeGreaterThan(205);
  // The board on the wall is the counting game.
  await change(page, (w) => Object.assign(w.players[0]!, { x: 219.4, z: -1.1, facing: Math.PI }));
  await press(page, 'e');
  await expect(page.locator('.lesson')).toBeVisible();
  for (let question = 0; question < 4; question++) {
    await expect(page.locator('.lesson .dot.on:not(.pips .dot)')).toHaveCount(question);
    await expect(page.locator('.lesson .item.on')).toHaveCount(0);
    const count = await page.locator('.lesson .show .icon').count();
    const right = page.locator('.lesson .item', { has: page.locator('.digit', { hasText: new RegExp(`^${count}$`) }) });
    await choose(page, '.lesson', (await right.getAttribute('data-id'))!);
  }
  await expect.poll(async () => (await world(page)).school.stars).toBe(1);
  await expect(page.locator('.school')).toHaveCount(0);
  expect(errors).toEqual([]);
});
