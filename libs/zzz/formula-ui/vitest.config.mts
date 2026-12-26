import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/zzz/formula-ui',
  test: {
    name: 'zzz-formula-ui',
    watch: false,
    globals: true,
    environment: 'jsdom',
    // Keep MUI, Emotion, and sheet modules evaluated once per worker; test-setup
    // resets the DOM, sheet loaders, and i18n namespaces between files.
    isolate: false,
    setupFiles: ['src/test-setup.ts'],
    coverage: {
      reportsDirectory: '../../../coverage/libs/zzz/formula-ui',
    },
  },
})
