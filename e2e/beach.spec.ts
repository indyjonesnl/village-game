import { expect, test } from '@playwright/test';
import { advance, change, collectErrors, joinWithNewCharacter, press, startVillage, world } from './helpers';

test('go to the beach, catch a fish, give it to the museum, and find it all again later', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w) => {
    w.villagers = [{ ...w.villagers[0]!, id: 'curator', x: 10, z: 14, waitTicks: 1e6, seat: null }];
    w.ideas.push('sunflower', 'strawberry', 'beachPath', 'museum');
    Object.assign(w.players[0]!, { x: 0, z: 22.5, facing: 0 });
  });
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeLessThan(-60);
  await change(page, (w) => Object.assign(w.players[0]!, { x: -96.2, z: -10.4, facing: Math.PI, held: 'rod' }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.line).not.toBeNull();
  // Patience: after three missed bites the fish hooks itself.
  await change(page, (w) => Object.assign(w.players[0]!.line!, { misses: 3, wait: 2, fish: 'mackerel' }));
  await advance(page, 5);
  await expect.poll(async () => (await world(page)).found).toEqual(['mackerel']);

  await change(page, (w) => Object.assign(w.players[0]!, { x: 20.4, z: 2.8, facing: Math.PI, held: 'carrot' }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeGreaterThan(140);
  await change(page, (w) => Object.assign(w.players[0]!, { x: 169.5, z: -0.5, facing: Math.PI }));
  await press(page, 'e');
  await expect(page.locator('.museum')).toBeVisible();
  await expect(page.locator('.museum .item .icon.dark')).toHaveCount(17);
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).given).toEqual(['mackerel']);
  await press(page, 'Space');
  await expect(page.locator('.museum')).toHaveCount(0);
  await change(page, (w) => Object.assign(w.players[0]!, { x: 169.5, z: 1.75, facing: 0 }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeLessThan(30);

  await press(page, 'Escape');
  await expect(page.locator('.pause')).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('.title img.photo')).toHaveCount(1);
  await press(page, 'e');
  await expect(page.locator('.characters')).toBeVisible();
  const kept = await world(page);
  expect([kept.found, kept.given]).toEqual([['mackerel'], ['mackerel']]);
  expect(errors).toEqual([]);
});
