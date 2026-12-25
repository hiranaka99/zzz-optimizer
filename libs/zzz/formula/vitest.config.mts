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
    // Loading the formulas takes longer than testing them, so local runs load them
    // once per worker. Sheets loaded by one file then stay loaded for the next, so CI
    // isolates every file to catch a test that doesn't load what it needs.
    isolate: !!process.env['CI'],
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: '../../../coverage/libs/zzz/formula',
      provider: 'v8',
    },
  },
})
