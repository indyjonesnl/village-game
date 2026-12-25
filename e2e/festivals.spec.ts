import { expect, test } from '@playwright/test';
import { change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

test('a festival: flags, soup from the basket, a hat for joining in, and rockets another season', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  const goTo = (calendar: number) =>
    change(page, (w, day, mine) => {
      w.calendar = day;
      // An ordinary day always lies between two festivals.
      w.party.started = false;
      w.clock = 19 * 500;
      mine.basket.carrot.normal = 2;
      Object.assign(w.players[0]!, { x: 0, z: -2.3, facing: Math.PI, held: 'carrot' });
    }, calendar);

  await goTo(14);
  await expect.poll(async () => (await world(page)).party.started).toBe(true);
  await expect(page.locator('.season .dot.party.now')).toBeVisible();
  await press(page, 'e');
  await expect(page.locator('.party.panel')).toBeVisible();
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).party.soup).toEqual(['carrot']);
  expect((await mine(page)).basket.carrot.normal).toBe(1);
  expect((await world(page)).gifts).toContain('pumpkinHat');
  await press(page, 'Space');
  await expect(page.locator('.party.panel')).toHaveCount(0);

  await goTo(29);
  await expect.poll(async () => (await world(page)).party.soup).toEqual([]);
  await press(page, 'e');
  await expect(page.locator('.party.panel')).toBeVisible();
  await press(page, 'd', 'e');
  await expect.poll(async () => (await world(page)).gifts).toContain('rocketHat');
  await expect(page.locator('.not-saving.shown')).toHaveCount(0);
  expect(errors).toEqual([]);
});
