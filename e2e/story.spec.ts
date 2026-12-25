import { expect, type Page, test } from '@playwright/test';
import { advance, change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

const NORTH = Math.PI;
/** Walks are skipped; one real walk is in play.spec.ts. */
const put = (page: Page, slot: number, x: number, z: number, facing = 0) =>
  change(page, (w, to) => void Object.assign(w.players.find((p) => p.slot === to.slot)!, to), { slot, x, z, facing });
const TILE = { x: -8.25, z: -1.25 };
const NEXT_TILE = { x: -6.75, z: -1.25 };

test('two players, from an empty village to the new neighbour', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await press(page, 'Enter');
  await joinWithNewCharacter(page, 1);
  // Villagers wait at the far side, so that nobody is greeted by accident.
  await change(page, (w) => w.villagers.forEach((v, i) => Object.assign(v, { x: 12 + i, z: 14, waitTicks: 1e6 })));

  await put(page, 0, TILE.x, TILE.z);
  await put(page, 1, NEXT_TILE.x, NEXT_TILE.z);
  await press(page, 'e', 'Enter', 'e', 'Enter');
  await expect.poll(async () => (await world(page)).deeds).toMatchObject({ plant: 2, water: 2 });
  await advance(page, 3100);
  await press(page, 'e', 'Enter');
  await expect.poll(async () => (await world(page)).deeds.harvest).toBe(2);
  expect((await world(page)).gifts).toEqual(['goldenCrown']);

  await put(page, 0, -1.5, 2.2, NORTH);
  await press(page, 'e');
  await expect(page.locator('.sell')).toBeVisible();
  await press(page, 'e');
  await expect.poll(async () => (await mine(page)).coins).toBeGreaterThanOrEqual(10);

  await change(page, (w) => {
    Object.assign(w.villagers[0]!, { x: 0, z: 6 });
  });
  await put(page, 1, 0, 7.2, NORTH);
  await press(page, 'Enter');
  await expect(page.locator('.half[data-slot="1"] .bubble.shown .icon')).toBeVisible();
  await change(page, (w) => void Object.assign(w.villagers[0]!, { x: 12, z: 14 }));

  // An hour of farming, skipped.
  await change(page, (w, _, mine) => {
    Object.assign(w.deeds, { harvest: 12, water: 40 });
    mine.coins = 400;
  });
  await put(page, 0, -1, -7, NORTH);
  await press(page, 'e');
  for (const idea of ['sunflower', 'bigCan', 'sprinkler'] as const)
    while (!(await world(page)).ideas.includes(idea)) {
      await page.locator(`.ideas [data-id=${idea}]`).click();
      await page.waitForTimeout(80);
    }
  await expect.poll(async () => (await world(page)).ideas).toEqual(['sunflower', 'bigCan', 'sprinkler']);
  await press(page, 'Space');
  await put(page, 0, 6, -4.6, NORTH);
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeGreaterThan(200);
  await put(page, 0, 253.2, -0.3, NORTH);
  await press(page, 'e');
  await page.locator('.shop [data-id=sprinkler]').click();
  await expect.poll(async () => (await mine(page)).coins).toBe(400 - 40 - 120 - 40);
  await press(page, 'Space');

  await put(page, 0, TILE.x, TILE.z);
  for (let i = 0; i < 6 && (await world(page)).players[0]!.held !== 'sprinkler'; i++) await press(page, 'r');
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).arrival).toBe('pending');

  await put(page, 0, 96.7, 0, NORTH);
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.inBed).toBe(true);
  expect((await world(page)).day).toBe(1);
  await put(page, 1, 96.7, 0, NORTH);
  await press(page, 'Enter');
  await expect.poll(async () => (await world(page)).day).toBe(2);
  const morning = await world(page);
  expect(morning.villagers.map((v) => v.id)).toContain('newcomer');
  expect(morning.gifts).toEqual(['goldenCrown', 'sprinklerCap', 'partyHat']);
  await expect(page.locator('.card').first()).toBeVisible();

  await page.waitForTimeout(1000);
  await page.reload();
  await expect(page.locator('.title img.photo')).toHaveCount(1);
  await press(page, 'e');
  await expect(page.locator('.characters')).toBeVisible();
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players.length).toBe(1);
  const again = await world(page);
  expect(again.villagers.map((v) => v.id)).toContain('newcomer');
  expect(again.gifts).toHaveLength(3);
  expect(again.tiles.some((t) => t.sprinkler)).toBe(true);
  const planted = again.deeds.plant;
  await put(page, 0, NEXT_TILE.x, NEXT_TILE.z);
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).deeds.plant).toBe(planted + 1);
  expect(errors).toEqual([]);
});
