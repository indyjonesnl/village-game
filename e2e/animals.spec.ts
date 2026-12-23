import { expect, test } from '@playwright/test';
import { change, collectErrors, joinWithNewCharacter, press, startVillage, world } from './helpers';

test('buy a chicken, lead it into a pen, build a fence, find an egg, and find it all back', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w) => {
    w.villagers = [];
    w.arrival = 'done';
    w.coins = 130;
    Object.assign(w.players[0]!, { x: 5, z: 2.4, facing: Math.PI });
  });
  await press(page, 'e');
  await expect(page.locator('.animal-store')).toBeVisible();
  await press(page, 's', 'e', 'w', 'e');
  await expect(page.locator('.animal-store')).toHaveCount(0);
  await expect(page.locator('.card')).toBeVisible();
  const bought = await world(page);
  expect(bought).toMatchObject({ coins: 25, fencePieces: 1, animals: [{ kind: 'chicken', follow: 0 }] });

  // Out on the grass: the chicken comes along and stays when asked.
  await change(page, (w) => void Object.assign(w.players[0]!, { x: -2, z: 19, facing: 0 }));
  await expect.poll(async () => (await world(page)).animals[0]!.z).toBeGreaterThan(15);
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).animals[0]!.follow).toBeNull();
  await change(page, (w) => void Object.assign(w.players[0]!, { x: 8, z: 20, facing: 0 }));
  await press(page, 'q');
  expect((await world(page)).players[0]!.held).toBe('fence');
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).fences).toEqual([{ gx: 8, gz: 21 }]);

  await change(page, (w) => void w.goods.push({ id: 'egg', golden: false, x: 8, z: 20 }));
  await expect.poll(async () => (await world(page)).basket.egg.normal).toBe(1);
  await press(page, 'Escape');
  await expect(page.locator('.pause')).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('.title img.photo')).toHaveCount(1);
  await press(page, 'e');
  await expect(page.locator('.characters')).toBeVisible();
  const back = await world(page);
  expect(back).toMatchObject({ fences: [{ gx: 8, gz: 21 }], basket: { egg: { normal: 1 } }, animals: [{ kind: 'chicken', name: bought.animals[0]!.name }] });
  expect(errors).toEqual([]);
});
