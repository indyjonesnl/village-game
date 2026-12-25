import { expect, test } from '@playwright/test';
import { change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

test('two children each have their own things, share through the chest and give each other something', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w) => {
    w.villagers = [];
    w.chest.coins = 41;
    w.chest.seeds.pumpkin = 2;
  });
  await press(page, 'Enter');
  await joinWithNewCharacter(page, 1);
  const { avatars } = await world(page);
  expect(avatars[0]!.emblem).not.toBe(avatars[1]!.emblem);
  expect(avatars[0]!.color).not.toBe(avatars[1]!.color);
  await expect(page.locator('.half[data-slot="1"] .hud .card')).toContainText('in the chest');

  await change(page, (w) => void Object.assign(w.players[0]!, { x: -7.6, z: -5.2, facing: Math.PI }));
  await press(page, 'e');
  await expect(page.locator('.exchange.chest')).toBeVisible();
  await page.locator('.exchange [data-id=share]').click();
  await expect.poll(async () => Object.values((await world(page)).packs).map((pack) => pack.coins).sort()).toEqual([20, 21]);
  await press(page, 'Space');
  await expect(page.locator('.exchange')).toHaveCount(0);

  await change(page, (w, _, mine) => {
    mine.basket.carrot.normal = 2;
    Object.assign(w.players[0]!, { x: -4, z: 20, facing: Math.PI / 2 });
    Object.assign(w.players[1]!, { x: -3, z: 20 });
  });
  await press(page, 'e');
  await expect(page.locator('.exchange.give')).toBeVisible();
  await page.locator('.exchange [data-id="basket.carrot"]').click();
  await expect.poll(async () => (await mine(page)).basket.carrot.normal).toBe(1);
  await expect(page.locator('.half[data-slot="1"] .catch')).toContainText('+1');
  expect(errors).toEqual([]);
});
