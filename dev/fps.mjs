// node dev/fps.mjs [headed]: measures split screen in real Chrome. Needs "npm run dev -- --port 5199".
// VSYNC=1 keeps the normal screen speed; without it the card runs as fast as it can.
// Choose a graphics card with the usual Linux settings, for example
// __NV_PRIME_RENDER_OFFLOAD=1 __GLX_VENDOR_LIBRARY_NAME=nvidia node dev/fps.mjs
import { chromium } from '@playwright/test';
const browser = await chromium.launch({
  channel: 'chrome',
  headless: process.argv[2] !== 'headed',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.env.VSYNC ? [] : ['--disable-gpu-vsync', '--disable-frame-rate-limit']), ...(process.env.ANGLE ? ['--use-angle=' + process.env.ANGLE] : [])],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('http://localhost:5199/village-game/?test');
await page.waitForSelector('.title');
const press = async (...keys) => { for (const key of keys) { await page.keyboard.press(key, { delay: 60 }); await page.waitForTimeout(120); } };
const join = async (slot, right, act) => {
  const selected = (screen) => page.locator(`.half[data-slot="${slot}"] .${screen} .selected`).getAttribute('data-id');
  await page.waitForSelector(`.half[data-slot="${slot}"] .characters`);
  while ((await selected('characters')) !== 'new') await press(right);
  await press(act);
  await page.waitForSelector(`.half[data-slot="${slot}"] .wardrobe`);
  while ((await selected('wardrobe')) !== 'done') await press(right);
  await press(act);
};
await press('e');
await join(0, 'd', 'e');
await press('Enter');
await join(1, 'ArrowRight', 'Enter');
await page.waitForFunction(() => window.__village.world().players.length === 2);
const result = await page.evaluate(async () => {
  const w = window.__village.world();
  w.tiles.forEach((t, i) => (t.crop = { id: ['carrot', 'sunflower', 'strawberry', 'pumpkin'][i % 4], growth: 5000, wetGrowth: 0 }));
  const frames = [];
  let last = performance.now();
  const end = last + 6000;
  while (last < end) {
    await new Promise(requestAnimationFrame);
    const now = performance.now();
    frames.push(now - last);
    last = now;
  }
  frames.sort((a, b) => a - b);
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    card: gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    players: w.players.length,
    fps: Math.round(1000 / (frames.reduce((a, b) => a + b) / frames.length)),
    over50ms: frames.filter((f) => f > 50).length,
    slowest1percent: +frames[Math.floor(frames.length * 0.99)].toFixed(1),
    canvas: document.querySelector('#view').width + 'x' + document.querySelector('#view').height,
  };
});
console.log(JSON.stringify(result));
await browser.close();
