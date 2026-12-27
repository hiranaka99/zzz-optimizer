import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { build, transformSync } from 'esbuild'

// Keep each module's own URL, including dependencies like the shared worker
// pool. Its child worker path is relative to that module, not the coordinator.
const result = await build({
  entryPoints: [process.argv[2]],
  bundle: true,
  platform: 'node',
  write: false,
  plugins: [
    {
      name: 'module-url',
      setup(build) {
        build.onLoad({ filter: /\.[cm]?[jt]s$/ }, ({ path }) => {
          const source = readFileSync(path, 'utf8')
          if (!source.includes('import.meta.url')) return
          const { code } = transformSync(source, {
            loader: 'ts',
            define: {
              'import.meta.url': JSON.stringify(pathToFileURL(path).href),
            },
          })
          return { contents: code }
        })
      },
    },
  ],
})
process.stdout.write(result.outputFiles[0].text)
