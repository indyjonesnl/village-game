import { expect, type Page, test } from '@playwright/test';
import { collectErrors, press, startVillage } from './helpers';

/** Two pretend Xbox controllers. */
async function plugInTwo(page: Page) {
  await page.addInitScript(() => {
    const pads = [0, 1].map((index) => ({ index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }));
    Object.assign(window, { pads });
    navigator.getGamepads = () => pads as unknown as Gamepad[];
  });
}
async function push(page: Page, pad: number, button = 0) {
  await page.evaluate(async ([p, b]) => {
    const { buttons } = (window as any).pads[p!];
    const frames = async (n: number) => {
      for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
    };
    buttons[b!].pressed = true;
    await frames(3);
    buttons[b!].pressed = false;
    await frames(3);
  }, [pad, button]);
}

test('after a click on a village, two controllers can both play', async ({ page }) => {
  const errors = collectErrors(page);
  await plugInTwo(page);
  await page.goto('?test');
  await page.locator('.title [data-id="0"]').click();
  await expect(page.locator('.half[data-slot="0"] .characters')).toBeVisible();
  await push(page, 0);
  await expect(page.locator('.half[data-slot="0"] .wardrobe')).toBeVisible();
  await expect(page.locator('.join-in')).toBeVisible();
  await push(page, 1);
  await expect(page.locator('.half[data-slot="1"] .characters')).toBeVisible();
  await expect(page.locator('.join-in')).toBeHidden();
  expect(errors).toEqual([]);
});

test('"previous page" stays in the village', async ({ page }) => {
  await page.goto('about:blank');
  await startVillage(page);
  await expect(page.locator('.characters')).toBeVisible();
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => history.back());
    await expect.poll(() => page.evaluate(() => history.state?.playing)).toBe(true);
  }
  await page.keyboard.press('Alt+ArrowLeft');
  await expect(page.locator('.characters')).toBeVisible();
});

test('the full screen can be entered and left from the title', async ({ page }) => {
  await page.goto('?test');
  const item = page.locator('.title [data-id=fullScreen]');
  const full = () => page.evaluate(() => document.fullscreenElement !== null);
  await expect(item).toBeVisible();
  await press(page, 's', 'a');
  await expect(item).toHaveClass(/selected/);
  await press(page, 'e');
  await expect.poll(full).toBe(true);
  await expect(item).toHaveAttribute('aria-label', 'Small screen');
  await item.click();
  await expect.poll(full).toBe(false);
});
