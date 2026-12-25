import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  root: import.meta.dirname,
  cacheDir: '../../../node_modules/.vite/libs/zzz/formula',

  plugins: [],

  // Uncomment this if you are using workers.
  // worker: {
  //  plugins: [ nxViteTsPaths() ],
  // },

  test: {
    name: 'zzz-formula',
    watch: false,
    globals: true,
    environment: 'node',
    // Loading the formulas takes longer than testing them, so load them once
    // per worker. test-setup resets the runtime sheet registry between files so
    // a test that forgets loadFormulaSheets still fails.
    isolate: false,
    setupFiles: ['src/test-setup.ts'],
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: '../../../coverage/libs/zzz/formula',
      provider: 'v8',
    },
  },
})
