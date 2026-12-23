import { expect, type Page, test } from '@playwright/test';
import type { World } from '../src/sim/types';

const world = (page: Page) => page.evaluate(() => (window as any).__village.world() as World);
const advance = (page: Page, steps: number) => page.evaluate((n) => (window as any).__village.advance(n), steps);

test('a carrot from seed to basket, then a second player joins', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('?test');
  await page.keyboard.press('e');
  await expect.poll(async () => (await world(page)).players.length).toBe(1);

  await page.keyboard.down('a');
  await expect.poll(async () => (await world(page)).players[0]!.x, { timeout: 20_000 }).toBeLessThan(-4);
  await page.keyboard.up('a');
  await page.keyboard.press('e');
  await expect.poll(async () => (await world(page)).tiles.filter((t) => t.crop).length).toBe(1);
  await page.keyboard.press('e');
  await expect.poll(async () => (await world(page)).deeds.water).toBe(1);
  await advance(page, 3100);
  await page.keyboard.press('e');
  await expect.poll(async () => (await world(page)).deeds.harvest).toBe(1);
  const { carrot } = (await world(page)).basket;
  expect(carrot.normal + carrot.golden).toBe(1);

  await page.keyboard.press('Enter');
  await expect.poll(async () => (await world(page)).players.length).toBe(2);
  expect(errors).toEqual([]);
});
