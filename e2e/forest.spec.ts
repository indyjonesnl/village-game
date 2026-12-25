import { expect, test } from '@playwright/test';
import { advance, change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

test('go to the forest, catch an insect, knock down a log, and come home', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w) => {
    w.ideas.push('sunflower', 'bigField', 'forestPath');
    Object.assign(w.players[0]!, { x: -22.4, z: 0, facing: -Math.PI / 2 });
  });
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeLessThan(-140);

  await change(page, (w) => {
    w.insects = [{ id: 1, kind: 'grasshopper', x: -183, z: 0, toX: -183, toZ: 0, rest: 1e6, misses: 3 }];
    Object.assign(w.players[0]!, { x: -183, z: 1, facing: Math.PI, held: 'net' });
  });
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).found).toEqual(['grasshopper']);

  await change(page, (w) => {
    w.logs = [3, 3, 3, 3, 3, 3];
    Object.assign(w.players[0]!, { x: -186, z: -8.7, facing: Math.PI, held: 'carrot' });
  });
  for (let i = 0; i < 3; i++) {
    await press(page, 'e');
    await advance(page, 5);
  }
  await expect.poll(async () => (await mine(page)).basket.wood.normal).toBe(1);

  await change(page, (w) => Object.assign(w.players[0]!, { x: -177.6, z: 2, facing: Math.PI / 2 }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeGreaterThan(-24);
  expect(errors).toEqual([]);
});
