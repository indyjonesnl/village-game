import { expect, test } from '@playwright/test';
import { advance, change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

test('sail to the island, shake a palm, dive and open the chest', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w) => {
    w.ideas.push('sunflower', 'strawberry', 'beachPath', 'museum', 'boat');
    w.clock = 2999;
    Object.assign(w.players[0]!, { x: -95.6, z: -7, facing: Math.PI });
  });
  await advance(page, 2);
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeLessThan(-700);

  await change(page, (w) => Object.assign(w.players[0]!, { x: -755, z: 6.6, facing: Math.PI }));
  for (const left of [1, 0]) {
    await press(page, 'e');
    await expect.poll(async () => (await world(page)).palms[0]).toBe(left);
  }
  expect((await mine(page)).basket.coconut.normal).toBe(2);

  // Into the lagoon, and under water.
  await change(page, (w) => Object.assign(w.players[0]!, { x: -749, z: -5 }));
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeLessThan(-800);
  await change(page, (w) => Object.assign(w.players[0]!, { x: -841, z: -4.7, facing: Math.PI }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).chests[2]).toBe(false);
  expect((await world(page)).found.some((id) => ['oldCoin', 'compass', 'seaCrown'].includes(id))).toBe(true);
  await expect(page.locator('.not-saving.shown')).toHaveCount(0);
  expect(errors).toEqual([]);
});
