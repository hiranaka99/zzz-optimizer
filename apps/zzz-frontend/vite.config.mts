// viteStaticCopy contains some `require`, so we need to have our config as .mts instead of .ts.
// https://vitejs.dev/guide/troubleshooting.html#this-package-is-esm-only

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { nxReadySignal } from '@nx/vite/plugins/nx-ready-signal.plugin'
/// <reference types='vitest' />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, normalizePath } from 'vite'
import { viteStaticCopy } from 'vite-plugin-static-copy'
import { gameImages } from './gameImages.mjs'
import pkg from './package.json' with { type: 'json' }

// Use the generated specialty data at build time. Group the stat maps too,
// since otherwise the UI's shared imports split them into individual files.
const { wengine }: { wengine: Record<string, { type: string }> } = JSON.parse(
  readFileSync(
    resolve(
      import.meta.dirname,
      '../../libs/zzz/stats/src/wengineStat_gen.json'
    ),
    'utf8'
  )
)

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
    {
      name: 'preload-inter',
      apply: 'build',
      transformIndexHtml(_, { bundle }) {
        const font = Object.keys(bundle ?? {}).find((file) =>
          /\/inter-latin-wght-normal-[^/]+\.woff2$/.test(file)
        )
        if (!font) throw new Error('Missing Latin Inter variable font')
        return [
          {
            tag: 'link',
            attrs: {
              rel: 'preload',
              as: 'font',
              type: 'font/woff2',
              crossorigin: true,
              href: `./${font}`,
            },
            injectTo: 'head-prepend',
          },
        ]
      },
    },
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
          // Only the HTTP backend's remaining namespaces. The shell, route
          // strings and authored sheet labels are already in hashed JS.
          src: [
            '../../libs/common/localization/assets/locales/!(en)/common.json',
            '../../libs/zzz/dm-localization/assets/locales/en/{bangboo_*,char_*,disc_*,wengine_*,tooltips}_gen.json',
          ].map((pattern) =>
            normalizePath(resolve(import.meta.dirname, pattern))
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
              name(id) {
                const key = normalizePath(id).match(
                  /\/zzz\/(?:formula\/src\/data\/wengine\/sheets|stats\/src\/mappedStats\/wengine\/maps)\/(\w+)\.ts$/
                )?.[1]
                if (!key) return
                return `wengine-${wengine[key].type}`
              },
              includeDependenciesRecursively: false,
            },
            {
              // Deferred features reuse small parts of the shell. Keep those
              // shared modules together instead of emitting a request per helper.
              name: 'shell',
              test: /[\\/]libs[\\/]/,
              tags: ['$initial'],
              includeDependenciesRecursively: false,
            },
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
