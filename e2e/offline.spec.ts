import { expect, test } from '@playwright/test';
import { change, joinWithNewCharacter, press, startVillage, world } from './helpers';

test('after the first visit the game works without internet, and never talks to anyone else', async ({ page, context }) => {
  const strangers: string[] = [];
  context.on('request', (r) => {
    const url = new URL(r.url());
    if (url.protocol.startsWith('http') && url.host !== 'localhost:4173') strangers.push(r.url());
  });
  await page.goto('?test');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1000);
  await context.setOffline(true);
  await startVillage(page);
  await joinWithNewCharacter(page, 0);
  await change(page, (w) => void Object.assign(w.players[0]!, { x: -5, z: 0 }));
  await press(page, 'e');
  await expect.poll(async () => (await world(page)).tiles.filter((t) => t.crop).length).toBe(1);
  expect(strangers).toEqual([]);
});

test('the browser can install it as an app', async ({ page, request }) => {
  await page.goto('');
  const address = await page.locator('link[rel=manifest]').getAttribute('href');
  const manifest = await (await request.get(new URL(address!, page.url()).href)).json();
  expect(manifest).toMatchObject({ name: 'Village Game', display: 'standalone', start_url: '/village-game/', scope: '/village-game/' });
  for (const { src } of manifest.icons) expect((await request.get(new URL(src, new URL(address!, page.url())).href)).status(), src).toBe(200);
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
});
