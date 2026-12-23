import { expect, test } from '@playwright/test';
import { change, joinWithNewCharacter, press, startVillage } from './helpers';

test('a full field in split screen stays within the drawing budget', async ({ page }) => {
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await press(page, 'Enter');
  await joinWithNewCharacter(page, 1);
  await change(page, (w) => {
    const ids = ['carrot', 'sunflower', 'strawberry', 'tomato', 'pumpkin', 'watermelon'] as const;
    w.tiles = Array.from({ length: 48 }, (_, i) => ({
      gx: (i % 6) - 2, gz: Math.floor(i / 6), wetTicks: 0, sprinkler: i === 5,
      crop: i === 5 ? null : { id: ids[i % 6]!, growth: [100, 4500, 8000, 24000][Math.floor(i / 4) % 4]!, wetGrowth: 0 },
    }));
    w.ideas.push('sunflower', 'bigField', 'wideField', 'hugeField');
    w.players.forEach((p, i) => Object.assign(p, { x: i * 1.5 - 2, z: 2 }));
    w.villagers.push({ ...w.villagers[0]!, id: 'newcomer' });
    w.villagers.forEach((v, i) => Object.assign(v, { x: i - 2, z: 4, waitTicks: 9999 }));
  });
  await page.waitForTimeout(1500);
  const calls = await page.evaluate(() => (window as any).__village.calls());
  console.log('draw calls', calls);
  expect(calls).toBeGreaterThan(50);
  expect(calls).toBeLessThanOrEqual(300);
});
