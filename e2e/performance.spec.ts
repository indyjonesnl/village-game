import { expect, test } from '@playwright/test';
import { change, joinWithNewCharacter, press, startVillage } from './helpers';

test('a full field in split screen stays within the drawing budget', async ({ page }) => {
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await press(page, 'Enter');
  await joinWithNewCharacter(page, 1);
  await change(page, (w) => {
    const ids = ['carrot', 'sunflower', 'strawberry', 'wheat', 'pumpkin', 'watermelon'] as const;
    w.tiles = Array.from({ length: 48 }, (_, i) => ({
      gx: (i % 6) - 2, gz: Math.floor(i / 6), wetTicks: 0, sprinkler: i === 5,
      crop: i === 5 ? null : { id: ids[i % 6]!, growth: [100, 4500, 8000, 24000][Math.floor(i / 4) % 4]!, wetGrowth: 0 },
    }));
    w.ideas.push('sunflower', 'bigField', 'wideField', 'hugeField', 'strawberry', 'beachPath', 'museum', 'flowerShop', 'bakery', 'school', 'forestPath', 'mountainPath', 'workshop');
    w.arrival = 'done';
    w.animals = Array.from({ length: 16 }, (_, i) => ({
      id: i + 1, kind: (['chicken', 'bunny', 'capybara', 'penguin', 'fox', 'parrot', 'turtle'] as const)[i % 7]!, name: 'Pip', color: i % 3, x: i % 6, z: 5 + Math.floor(i / 6), facing: 0,
      goalX: 0, goalZ: 0, waitTicks: 9999, follow: null, petted: false, fed: 0 as const, days: 0,
    }));
    w.fences = Array.from({ length: 150 }, (_, i) => ({ gx: (i % 30) - 15, gz: 16 + Math.floor(i / 30) }));
    w.goods = [{ id: 'egg', golden: false, x: 3, z: 6 }, { id: 'wool', golden: true, x: 4, z: 6 }];
    w.decorations = Object.keys(w.chest.decoBox).flatMap((kind, i) =>
      [0, 1, 2].map((n) => ({ id: i * 3 + n + 1, kind: kind as keyof typeof w.chest.decoBox, gx: (i % 9) * 2 - 8, gz: -4 + n * 5 + Math.floor(i / 9) * 2, turn: n, color: n })),
    );
    w.insects = (['monarch', 'peacock', 'mantis'] as const).map((kind, i) => ({ id: i + 1, kind, x: i, z: 1, toX: i, toZ: 1, rest: 9999, misses: 3 }));
    w.clock = 22 * 500;
    w.calendar = 19;
    w.players.forEach((p, i) => Object.assign(p, { x: i * 1.5 - 2, z: 2, held: 'net' }));
    w.villagers.push({ ...w.villagers[0]!, id: 'newcomer' }, { ...w.villagers[0]!, id: 'baker' }, { ...w.villagers[0]!, id: 'curator' }, { ...w.villagers[0]!, id: 'florist' }, { ...w.villagers[0]!, id: 'teacher' }, { ...w.villagers[0]!, id: 'smith' });
    const kinds = Object.keys(w.chest.picked) as (keyof typeof w.chest.picked)[];
    w.flowers = Array.from({ length: 100 }, (_, i) => ({ kind: kinds[i % 7]!, gx: (i % 20) - 10, gz: 9 + Math.floor(i / 20), bloom: i % 3 > 0, wet: false, tries: 0 }));
    w.oven = [{ id: 'bread', golden: false, ticks: 0 }];
    Object.values(w.friends).forEach((f) => (f.wish = { item: 'carrot', count: 4 }));
    w.villagers.forEach((v, i) => Object.assign(v, { x: i - 2, z: 4, waitTicks: 9999 }));
  });
  await page.waitForTimeout(1500);
  const calls = await page.evaluate(() => (window as any).__village.calls());
  console.log('draw calls', calls);
  expect(calls).toBeGreaterThan(50);
  expect(calls).toBeLessThanOrEqual(300);
});
