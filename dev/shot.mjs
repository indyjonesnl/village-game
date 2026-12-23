// node dev/shot.mjs <address> <output.png> [width] [height]
import { chromium } from '@playwright/test';
const [url, out, width = '1500', height = '1400'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: +width, height: +height } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.text()));
page.on('pageerror', (e) => console.log(String(e)));
await page.goto(url);
await page.waitForTimeout(2500);
await page.screenshot({ path: out });
await browser.close();
