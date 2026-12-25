import { expect, test } from '@playwright/test';
import { change, collectErrors, joinWithNewCharacter, press, startVillage, world, mine } from './helpers';

test('buy a bench, put it down, paint it, sit on it, and find it back', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w, _, mine) => {
    w.villagers = [];
    mine.coins = 40;
    Object.assign(w.players[0]!, { x: -14.5, z: -5, facing: Math.PI });
  });
  await press(page, 'e');
  await expect(page.locator('.deco-cart')).toBeVisible();
  while ((await page.locator('.deco-cart .selected').getAttribute('data-id')) !== 'bench') await press(page, 'd');
  await press(page, 'e', 'Space');
  await expect(page.locator('.deco-cart')).toHaveCount(0);
  expect(await mine(page)).toMatchObject({ coins: 10, decoBox: { bench: 1 } });
  expect(await world(page)).toMatchObject({ players: [{ held: 'decoBox', deco: 'bench' }] });

  await change(page, (w) => void Object.assign(w.players[0]!, { x: -2, z: 19, facing: Math.PI }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).decorations).toMatchObject([{ kind: 'bench', turn: 0, color: 0 }]);
  expect((await world(page)).cosy).toEqual(['bench']);
  await press(page, 'e');
  await expect(page.locator('.deco-card')).toBeVisible();
  await press(page, 'd', 'd', 'e', 'Space');
  await expect(page.locator('.deco-card')).toHaveCount(0);
  await expect.poll(async () => (await world(page)).decorations[0]!.color).toBe(1);

  await press(page, 'e');
  await expect(page.locator('.deco-card')).toBeVisible();
  await press(page, 'Space', 'q');
  expect((await world(page)).players[0]!.held).toBe('carrot');
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.seat).not.toBeNull();
  await press(page, 's');
  await expect.poll(async () => (await world(page)).players[0]!.seat).toBeNull();

  await press(page, 'Escape');
  await expect(page.locator('.pause')).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('.title img.photo')).toHaveCount(1);
  await press(page, 'e');
  await expect(page.locator('.characters')).toBeVisible();
  expect(await world(page)).toMatchObject({ decorations: [{ kind: 'bench', color: 1 }], cosy: ['bench'] });
  expect(Object.values((await world(page)).packs)).toMatchObject([{ coins: 10 }]);
  expect(errors).toEqual([]);
});
