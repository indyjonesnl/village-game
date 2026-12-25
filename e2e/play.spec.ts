import { expect, test } from '@playwright/test';
import { advance, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

test('a carrot from seed to basket, then a second player joins', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);

  await page.keyboard.down('a');
  await expect.poll(async () => (await world(page)).players[0]!.x, { timeout: 20_000, intervals: [50] }).toBeLessThan(-4);
  await page.keyboard.up('a');
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).tiles.filter((t) => t.crop).length).toBe(1);
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).deeds.water).toBe(1);
  await advance(page, 3100);
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).deeds.harvest).toBe(1);
  const { carrot } = (await mine(page)).basket;
  // Carrots are in season in spring, so one in two gives an extra one.
  expect([1, 2]).toContain(carrot.normal + carrot.golden);

  await press(page, 'Enter');
  await joinWithNewCharacter(page, 1);
  await expect(page.locator('.half')).toHaveCount(2);
  const boxes = await Promise.all([0, 1].map((i) => page.locator('.half').nth(i).boundingBox()));
  expect(boxes[0]!.x + boxes[0]!.width).toBeCloseTo(boxes[1]!.x, 0);
  expect(errors).toEqual([]);
});
