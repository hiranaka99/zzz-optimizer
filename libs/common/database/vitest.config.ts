import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  root: __dirname,
  cacheDir: '../../../node_modules/.vite/libs/common/database',
  test: {
    watch: false,
    globals: true,
    coverage: {
      reportsDirectory: '../../../coverage/libs/common/database',
    },
  },
})
