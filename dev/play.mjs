// node dev/play.mjs <folder>: joins two players and takes pictures by day and night.
import { chromium } from '@playwright/test';
const out = process.argv[2];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.text()));
page.on('pageerror', (e) => console.log(String(e.stack)));
await page.goto('http://localhost:5199/village-game/?test');
await page.waitForTimeout(1500);
await page.screenshot({ path: out + '/empty.png' });
await page.keyboard.press('e');
await page.waitForTimeout(1200);
await page.evaluate(() => {
  const w = window.__village.world();
  const ids = ['carrot', 'sunflower', 'strawberry', 'pumpkin'];
  w.tiles.forEach((t, i) => (t.crop = { id: ids[i % 4], growth: [200, 3000, 1e9][Math.floor(i / 4)], wetGrowth: 0 }));
  const ripe = { carrot: 6000, sunflower: 8000, strawberry: 12000, pumpkin: 24000 };
  for (const t of w.tiles) t.crop.growth = t.crop.growth > 1e6 ? ripe[t.crop.id] : (t.crop.growth / 6000) * ripe[t.crop.id];
  w.tiles[1].wetTicks = 5000; w.tiles[5].crop = null; w.tiles[5].sprinkler = true;
  Object.assign(w.players[0], { x: -2.4, z: 2 });
});
await page.waitForTimeout(1500);
await page.screenshot({ path: out + '/day.png' });
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await page.evaluate(() => {
  const w = window.__village.world();
  w.clock = 22 * 500; w.ideas = ['sunflower', 'bigCan']; w.deeds.harvest = 9;
  Object.assign(w.players[1], { x: 0.5, z: -6 });
});
await page.waitForTimeout(1500);
await page.screenshot({ path: out + '/split.png' });
console.log('draw calls', await page.evaluate(() => window.__village.calls()));
await browser.close();
