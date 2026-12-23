import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/village-game/',
  build: { chunkSizeWarningLimit: 1500 },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
