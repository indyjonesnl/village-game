import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  // Computers without a graphics card, such as those of GitHub, draw everything slowly.
  timeout: 240_000,
  expect: { timeout: 20_000 },
  workers: 2,
  use: {
    baseURL: 'http://localhost:4173/village-game/',
    viewport: { width: 1280, height: 720 },
    // The same layout with a sixteenth of the pixels: nothing here looks at the picture itself.
    deviceScaleFactor: 0.25,
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173/village-game/',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
