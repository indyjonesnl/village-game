import { expect, test } from '@playwright/test';
import { advance, change, collectErrors, joinWithNewCharacter, mine, press, startVillage, world } from './helpers';

test('go to the mountains, open a rock, ride the mine cart, and have something made', async ({ page }) => {
  const errors = collectErrors(page);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w) => {
    w.ideas.push('sunflower', 'bigField', 'forestPath', 'mountainPath', 'crystalHall', 'workshop');
    w.rocks = w.rocks.map(() => 3);
    Object.assign(w.players[0]!, { x: 2, z: -22.6, facing: Math.PI });
  });
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeLessThan(-260);

  await change(page, (w) => Object.assign(w.players[0]!, { x: -286, z: -5.5, facing: Math.PI, held: 'pickaxe' }));
  for (let i = 0; i < 3; i++) {
    await press(page, 'e');
    await advance(page, 5);
  }
  await expect.poll(async () => (await mine(page)).basket.stone.normal).toBe(1);

  await change(page, (w) => Object.assign(w.players[0]!, { x: -274, z: -10.4, facing: Math.PI }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeLessThan(-340);
  await change(page, (w) => Object.assign(w.players[0]!, { x: -344.8, z: -3.8, facing: Math.PI }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.x).toBeLessThan(-375);

  await change(page, (w, _, mine) => {
    w.villagers.push({ ...w.villagers[0]!, id: 'smith', x: 0, z: 14, waitTicks: 9999 });
    mine.basket.wood.normal = 4;
    mine.coins = 100;
    Object.assign(w.players[0]!, { x: 352.5, z: -0.3, facing: Math.PI, held: 'carrot' });
  });
  await press(page, 'e');
  const menu = page.locator('.workshop');
  await expect(menu).toBeVisible();
  await press(page, 's');
  await expect(menu.locator('.selected')).toHaveAttribute('data-id', 'logBench');
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).players[0]!.held).toBe('decoBox');
  expect((await mine(page)).basket.wood.normal).toBe(0);
  expect(errors).toEqual([]);
});
