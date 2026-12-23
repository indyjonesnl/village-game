import { readFileSync } from 'node:fs';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

export default defineConfig({
  base: '/village-game/',
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    VitePWA({
      // Never asks and never reloads by itself: a new version waits until the game is closed.
      registerType: 'prompt',
      includeAssets: ['icons/icon.svg'],
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg}'], cleanupOutdatedCaches: true },
      manifest: {
        name: 'Village Game',
        short_name: 'Village',
        description: 'Make a place where everyone wants to live.',
        start_url: '/village-game/',
        scope: '/village-game/',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#a8e0f7',
        theme_color: '#8fcf6b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1500 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
