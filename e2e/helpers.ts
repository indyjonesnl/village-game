import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import type { Pack, World } from '../src/sim/types';

export const world = (page: Page): Promise<World> => page.evaluate(() => (window as any).__village.world());
export const advance = (page: Page, steps: number): Promise<void> => page.evaluate((n) => (window as any).__village.advance(n), steps);
const MINE = '((w) => (w.players[0] ? w.packs[w.players[0].avatarId] : w.chest))(window.__village.world())';
/** What the first player has with them. */
export const mine = (page: Page): Promise<Pack> => page.evaluate(MINE);
/** Changes the village, or what the first player has, directly, to skip long walks. Runs in the page. */
export const change = <T>(page: Page, action: (w: World, value: T, mine: Pack) => void, value?: T): Promise<void> =>
  page.evaluate(`(${action})(window.__village.world(), ${JSON.stringify(value)}, ${MINE})`);

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

/** Waits until the page has drawn a few pictures, however slow the computer is. */
const frames = (page: Page, count: number): Promise<void> =>
  page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
  }, count);

/** Presses a key like a child does: down for a moment, then up, and time for the game to notice. */
export async function press(page: Page, ...keys: string[]): Promise<void> {
  for (const key of keys) {
    await page.keyboard.down(key);
    await page.waitForTimeout(80);
    await frames(page, 2);
    await page.keyboard.up(key);
    await page.waitForTimeout(100);
    await frames(page, 2);
  }
}

export const KEYS = [
  { do: 'e', right: 'd', back: 'Space', left: 'a' },
  { do: 'Enter', right: 'ArrowRight', back: 'ShiftRight', left: 'ArrowLeft' },
] as const;

/** Makes a new character and walks into the village. */
export async function joinWithNewCharacter(page: Page, player: 0 | 1): Promise<void> {
  const keys = KEYS[player];
  const half = page.locator(`.half[data-slot="${player}"]`);
  await expect(half.locator('.characters')).toBeVisible();
  while ((await half.locator('.characters .selected').getAttribute('data-id')) !== 'new') await press(page, keys.right);
  await press(page, keys.do);
  await expect(half.locator('.wardrobe')).toBeVisible();
  while ((await half.locator('.wardrobe .selected').getAttribute('data-id')) !== 'done') await press(page, keys.right);
  await press(page, keys.do);
  await expect.poll(async () => (await world(page)).players.some((p) => p.slot === player)).toBe(true);
}

export async function startVillage(page: Page): Promise<void> {
  await page.goto('?test');
  await expect(page.locator('.title')).toBeVisible();
  await press(page, 'e');
}
