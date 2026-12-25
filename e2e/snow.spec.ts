import { expect, test } from '@playwright/test';
import { advance, change, collectErrors, joinWithNewCharacter, press, startVillage, world, mine } from './helpers';

test('take the cable car, ride a sledge, and win over a penguin', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w) => {
    w.ideas.push('sunflower', 'forestPath', 'mountainPath', 'cableCar');
    w.clock = 2999;
    Object.assign(w.players[0]!, { x: -264.2, z: -1.7, facing: Math.PI });
  });
  await advance(page, 2);
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeLessThan(-500);

  await change(page, (w) => Object.assign(w.players[0]!, { x: -524, z: -9.6, facing: Math.PI }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.sledge).not.toBeNull();
  await expect(page.locator('.hud .ride')).toBeVisible();
  const { coins } = await mine(page);
  await advance(page, 1200);
  await expect.poll(async () => (await world(page)).players[0]!.sledge).toBeNull();
  const after = await world(page);
  expect((await mine(page)).coins).toBeGreaterThan(coins);
  expect(after.players[0]!.x).toBeGreaterThan(-560);
  await expect(page.locator('.hud .card')).toContainText('What a ride!');

  for (let day = 1; day <= 3; day++) {
    await change(page, (w, _, mine) => {
      const penguin = w.wild.find((a) => a.kind === 'penguin')!;
      Object.assign(penguin, { x: -530, z: 2, goalX: -530, goalZ: 2, waitTicks: 9999, fed: false });
      mine.basket.perch.normal = 1;
      Object.assign(w.players[0]!, { x: -530, z: 3.2, facing: Math.PI });
    });
    await press(page, 'e');
    if (day < 3) await expect.poll(async () => (await world(page)).wild.find((a) => a.kind === 'penguin')!.trust).toBe(day);
  }
  await expect.poll(async () => (await world(page)).animals.map((a) => a.kind)).toEqual(['penguin']);
  await expect(page.locator('.not-saving.shown')).toHaveCount(0);
  expect(errors).toEqual([]);
});
