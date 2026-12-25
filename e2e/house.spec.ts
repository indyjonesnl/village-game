import { expect, test } from '@playwright/test';
import { change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

test('go inside, buy a sofa and wallpaper, sit down, and come out again', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await press(page, 'Enter');
  await joinWithNewCharacter(page, 1);
  await change(page, (w, _, mine) => {
    w.villagers = [];
    mine.coins = 200;
    Object.assign(w.players[0]!, { x: -10, z: -5.8, facing: Math.PI });
    Object.assign(w.players[1]!, { x: 0, z: 19 });
  });
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeGreaterThan(60);
  expect((await world(page)).players[1]!.x).toBe(0);

  await change(page, (w) => void Object.assign(w.players[0]!, { x: 103.7, z: -1.1, facing: Math.PI }));
  await press(page, 'e');
  const catalog = page.locator('.half[data-slot="0"] .catalog');
  await expect(catalog).toBeVisible();
  await press(page, 'e');
  while ((await catalog.locator('.selected').getAttribute('data-id')) !== 'sofa') await press(page, 'd');
  await press(page, 'e', 'Space');
  await catalog.locator('[data-id=wall]').click();
  await catalog.locator('[data-id=wall2]').click();
  await expect.poll(async () => (await world(page)).home.rooms[0]!.wall).toBe(2);
  await press(page, 'Space', 'Space');
  await expect(catalog).toHaveCount(0);
  expect((await mine(page)).coins).toBe(200 - 80 - 30);

  await change(page, (w) => void Object.assign(w.players[0]!, { x: 101, z: 0.2, facing: Math.PI }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).decorations).toMatchObject([{ kind: 'sofa', turn: 0 }]);
  await press(page, 'q', 'e');
  await expect.poll(async () => (await world(page)).players[0]!.seat).not.toBeNull();
  await press(page, 's');
  await change(page, (w) => void Object.assign(w.players[0]!, { x: 100, z: 2.3, facing: 0 }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeLessThan(0);

  await press(page, 'Escape');
  await expect(page.locator('.pause')).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator('.title img.photo')).toHaveCount(1);
  await press(page, 'e');
  await expect(page.locator('.characters').first()).toBeVisible();
  expect(await world(page)).toMatchObject({ decorations: [{ kind: 'sofa' }], home: { walls: [0, 2], rooms: [{ wall: 2 }, { wall: 0 }, { wall: 0 }] } });
  expect(errors).toEqual([]);
});
