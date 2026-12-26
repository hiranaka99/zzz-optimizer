import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  root: __dirname,
  cacheDir: '../../../node_modules/.vite/libs/test',
  test: {
    name: 'game-opt-engine',
    globals: true,
    environment: 'jsdom',
    coverage: {
      reportsDirectory: '../../../coverage/libs/test',
    },
  },
})
