import { expect, test } from '@playwright/test';
import { advance, change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

test('make a friend, grant a wish, and have the new baker make bread', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w, _, mine) => {
    w.villagers = w.villagers.filter((v) => v.id === 'gardener');
    Object.assign(w.villagers[0]!, { x: -2, z: 18, waitTicks: 1e6, seat: null });
    Object.assign(w.players[0]!, { x: -2, z: 19, facing: Math.PI });
    Object.assign(w.friends.gardener, { points: 15, wish: { item: 'carrot', count: 2 } });
    mine.basket.carrot.normal = 3;
  });
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).friends.gardener).toMatchObject({ hello: true, points: 16 });
  await press(page, 'e');
  await expect(page.locator('.friend')).toBeVisible();
  await expect(page.locator('.friend .hearts .icon:not(.dark)')).toHaveCount(2);
  await press(page, 'e');
  await expect(page.locator('.friend')).toHaveCount(0);
  await expect.poll(async () => (await world(page)).friends.gardener).toMatchObject({ points: 22, wish: null });

  await change(page, (w) => {
    w.ideas.push('sprinkler', 'bakery');
    w.clock = 6 * 500 - 5;
  });
  await advance(page, 10);
  await expect.poll(async () => (await world(page)).villagers.some((v) => v.id === 'baker')).toBe(true);
  await change(page, (w, _, mine) => {
    w.villagers = w.villagers.filter((v) => v.id === 'baker');
    Object.assign(w.villagers[0]!, { x: -8, z: 18, waitTicks: 1e6 });
    Object.assign(w.players[0]!, { x: 283.2, z: -0.3, facing: Math.PI });
    mine.basket.wheat.normal = 3;
  });
  await press(page, 'e');
  await expect(page.locator('.bakery')).toBeVisible();
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).oven).toMatchObject([{ id: 'bread' }]);
  await press(page, 'Space');
  await advance(page, 2100);
  await press(page, 'e');
  await expect.poll(async () => (await mine(page)).basket.bread.normal).toBe(1);
  expect((await world(page)).oven).toEqual([]);

  await press(page, 'Escape');
  await expect(page.locator('.pause')).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('.title img.photo')).toHaveCount(1);
  await press(page, 'e');
  await expect(page.locator('.characters')).toBeVisible();
  const kept = await world(page);
  expect(kept.friends.gardener.points).toBe(22);
  expect(kept.villagers.map((v) => v.id)).toContain('baker');
  expect(errors).toEqual([]);
});
