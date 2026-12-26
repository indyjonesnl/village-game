import { expect, test } from '@playwright/test';
import { change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

test('go to your own farm, plant, paint the roof, look inside, and find it all back', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await press(page, 'Enter');
  await joinWithNewCharacter(page, 1);
  await change(page, (w, _, mine) => {
    w.villagers = [];
    mine.coins = 400;
    Object.assign(w.players[0]!, { x: 22.6, z: 4.6, facing: Math.PI / 2 });
    Object.assign(w.players[1]!, { x: 0, z: 19 });
  });
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBe(486);
  expect((await world(page)).players[1]!.x).toBe(0);

  await change(page, (w) => void Object.assign(w.players[0]!, { x: 494.25, z: -4.25, facing: Math.PI }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).tiles.filter((t) => t.gx > 300 && t.crop).length).toBe(1);

  await change(page, (w) => void Object.assign(w.players[0]!, { x: 489.6, z: -4.2, facing: Math.PI }));
  await press(page, 'e');
  const board = page.locator('.half[data-slot="0"] .farm');
  await expect(board).toBeVisible();
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).farms[0]!.field).toBe(1);
  expect((await mine(page)).coins).toBe(320);
  await board.locator('[data-id=roof]').click();
  await board.locator('[data-id=paint4]').click();
  await expect.poll(async () => (await world(page)).farms[0]!.paint.roof).toBe(4);
  await press(page, 'Space', 'Space');
  await expect(board).toHaveCount(0);

  await change(page, (w) => void Object.assign(w.players[0]!, { x: 486, z: -4.7, facing: Math.PI }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBe(660);
  await change(page, (w) => void Object.assign(w.players[0]!, { x: 660, z: 2.3, facing: 0 }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBe(486);

  await press(page, 'Escape');
  await expect(page.locator('.pause')).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('.title img.photo')).toHaveCount(1);
  await press(page, 'e');
  await expect(page.locator('.characters').first()).toBeVisible();
  const saved = await world(page);
  expect(saved.farms.map((f) => [f.field, f.paint.roof])).toEqual([[1, 4], [0, null]]);
  expect(saved.tiles.filter((t) => t.gx > 300)).toHaveLength(24 + 12);
  expect(errors).toEqual([]);
});
