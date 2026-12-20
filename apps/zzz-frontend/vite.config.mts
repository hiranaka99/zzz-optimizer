// viteStaticCopy contains some `require`, so we need to have our config as .mts instead of .ts.
// https://vitejs.dev/guide/troubleshooting.html#this-package-is-esm-only

import { resolve } from 'node:path'
import { nxReadySignal } from '@nx/vite/plugins/nx-ready-signal.plugin'
/// <reference types='vitest' />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, normalizePath } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import { gameImages } from './gameImages.mjs'
import pkg from './package.json' with { type: 'json' }

function clientDefines(mode: string) {
  const env = loadEnv(mode, import.meta.dirname, 'NX_')
  // Only these public settings may be embedded in the browser bundle.
  const names = [
    'NX_SHOW_DEV_COMPONENTS',
    'NX_URL_GITHUB_API_GO_RELEASES',
    'NX_URL_GITHUB_GO',
    'NX_URL_GITHUB_GO_CURRENT_VERSION',
  ]
  return Object.fromEntries(
    names.map((name) => [
      `process.env.${name}`,
      JSON.stringify(env[name]) ?? 'undefined',
    ])
  )
}

export default defineConfig(({ mode }) => ({
  resolve: {
    tsconfigPaths: true,
  },
  base: '',
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/zzz-frontend',

  server: {
    port: 4200,
    host: 'localhost',
    // Vite automatically blocks files being served outside of the 'project root'
    // Because of the added project.json for version tracking in apps/zzz-frontend,
    // the project root is changed to apps/zzz-frontend incorrectly.
    // This sets it back to the correct workspace root
    fs: {
      allow: ['../..'],
    },
  },

  preview: {
    port: 4300,
    host: 'localhost',
  },

  plugins: [
    react(),
    gameImages(),
    viteStaticCopy({
      // static-copy v4 keeps each file's source path under `dest`. `stripBase: 4` drops
      // `libs/<game>/<lib>/assets` so locales land in `assets/locales`, where i18n loads them.
      targets: [
        {
          // Tesseract selects the LSTM build matching the browser's SIMD support.
          src: normalizePath(
            resolve(
              '../../node_modules/tesseract.js-core/tesseract-core*-lstm.wasm.js'
            )
          ),
          dest: 'ocr',
          rename: { stripBase: true },
        },
        {
          src: normalizePath(
            resolve('../../libs/common/localization/assets/locales')
          ),
          dest: 'assets',
          rename: { stripBase: 4 },
        },
        {
          src: normalizePath(
            resolve('../../libs/zzz/localization/assets/locales')
          ),
          dest: 'assets',
          rename: { stripBase: 4 },
        },
        {
          src: normalizePath(
            resolve('../../libs/zzz/dm-localization/assets/locales')
          ),
          dest: 'assets',
          rename: { stripBase: 4 },
        },
        {
          src: normalizePath(resolve('../../apps/zzz-frontend/assets/*')),
          dest: 'assets',
        },
      ],
      // Force page to reload if we change any of the above files
      watch: {
        reloadPageOnChange: true,
      },
    }),
    nxReadySignal(),
  ],

  define: {
    ...clientDefines(mode),
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? mode),
    __VERSION__: JSON.stringify(pkg.version),
  },

  // Uncomment this if you are using workers.
  worker: {
    // https://vitejs.dev/guide/migration#worker-plugins-is-now-a-function
    plugins: () => [],
  },

  build: {
    assetsInlineLimit: 0,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
            },
            {
              name: 'vendor-i18n',
              test: /node_modules[\\/](react-i18next|i18next[^\\/]*)[\\/]/,
            },
            {
              name: 'vendor-mui',
              test: /node_modules[\\/](@mui|@emotion)[\\/]/,
              // Keep widgets used only by lazy pages out of startup.
              tags: ['$initial'],
            },
          ],
        },
      },
    },
    sourcemap: true,
    outDir: '../../dist/apps/zzz-frontend',
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },

  test: {
    watch: false,
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    reporters: ['default'],
    coverage: {
      reportsDirectory: '../../coverage/apps/zzz-frontend',
      provider: 'v8',
    },
  },
}))
