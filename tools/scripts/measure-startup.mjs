import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import { build, normalizePath, version } from 'vite'

// The app's Vite config resolves its static copy targets from this directory.
process.chdir('apps/zzz-frontend')
const { output } = await build({
  mode: 'production',
  logLevel: 'error',
  build: { write: false, sourcemap: false },
})
const chunks = new Map(
  output
    .filter((file) => file.type === 'chunk')
    .map((chunk) => [chunk.fileName, chunk])
)

// Follow static imports only. Shared dependencies count once per cold load.
function staticImports(roots) {
  const files = new Set(roots)
  for (const name of files) {
    for (const imported of chunks.get(name).imports) files.add(imported)
  }
  return files
}

const entries = [...chunks.values()].filter((chunk) => chunk.isEntry)
assert(entries.length, 'Missing app entry')
const startup = staticImports(entries.map((chunk) => chunk.fileName))
const features = {
  editor: '/ui/src/Disc/DiscEditor/',
  scanner: '/zzz/disc-scanner/',
  OCR: '/node_modules/tesseract.js/',
}
const sizes = new Map()
const modulesByFile = new Map()
console.log(
  `Node ${process.version}, Vite ${version}, gzip level 6, no source maps`
)
for (const [name, chunk] of chunks) {
  const modules = chunk.moduleIds.map(normalizePath)
  const included = Object.keys(features).filter((key) =>
    modules.some((id) => id.includes(features[key]))
  )
  const initial = startup.has(name)
  modulesByFile.set(name, included)
  sizes.set(name, {
    bytes: Buffer.byteLength(chunk.code),
    gzip: gzipSync(chunk.code, { level: 6 }).length,
  })
  console.log(
    initial ? 'initial' : 'deferred',
    name,
    sizes.get(name),
    included.join(', '),
    'imports',
    chunk.imports,
    'dynamic',
    chunk.dynamicImports
  )
}

function report(label, files) {
  let bytes = 0
  let gzip = 0
  for (const name of files) {
    bytes += sizes.get(name).bytes
    gzip += sizes.get(name).gzip
  }
  console.log(label, { chunks: files.size, bytes, gzip })
}
report('Startup', startup)
const routes = new Set()
for (const chunk of chunks.values()) {
  if (chunk.isDynamicEntry) {
    const source = normalizePath(chunk.facadeModuleId ?? chunk.fileName)
      .split('/libs/')
      .at(-1)
    const files = staticImports([chunk.fileName]).difference(startup)
    if (source.startsWith('zzz/page-')) {
      for (const file of files) routes.add(file)
    }
    report(`After home: ${source} (${chunk.fileName})`, files)
  }
}
if (process.argv.includes('--check')) {
  const formulaFiles = [...startup]
    .flatMap((file) => chunks.get(file).moduleIds)
    .map(normalizePath)
    .filter((id) => id.includes('/zzz/formula/src/'))
  assert(
    !formulaFiles.some((id) => /\/(buffs|formulas|calculator)\.ts$/.test(id)),
    'Formula listings, buffs or calculator reached startup'
  )
  for (const index of ['formulaCatalog', 'conditionals']) {
    assert(
      formulaFiles.some((id) => id.endsWith(`/meta/${index}.ts`)),
      `Missing ${index} for saved teams at startup`
    )
  }
  const featuresIn = (files) =>
    new Set([...files].flatMap((file) => modulesByFile.get(file)))
  assert.deepEqual(
    featuresIn(startup),
    new Set(),
    'Editor or scanning code reached startup'
  )
  assert.deepEqual(
    featuresIn(chunks.keys()),
    new Set(Object.keys(features)),
    'Missing deferred features'
  )
  assert(
    !featuresIn(routes).has('OCR'),
    'A route loads Tesseract before scanning'
  )
}
