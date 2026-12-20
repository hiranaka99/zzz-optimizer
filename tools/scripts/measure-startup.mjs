import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { build, normalizePath, version } from 'vite'

// The app's Vite config resolves its static copy targets from this directory.
process.chdir('apps/zzz-frontend')
// A synthetic value catches wholesale environment substitution without
// inspecting or printing any real build-host settings.
const marker = 'zzz-unrelated-environment-value'
process.env.ZZZ_BUILD_TEST = marker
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
  return { bytes, gzip }
}
// Follow only the route entry, not every dynamic import in that directory.
// In particular, Home does not request the parser until it has release notes.
const routes = new Set()
const pages = new Map()
const validation = new Set()
for (const chunk of chunks.values()) {
  if (!chunk.isDynamicEntry) continue
  const source = normalizePath(chunk.facadeModuleId ?? chunk.fileName)
  if (source.endsWith('/zzz/db-ui/src/ValidatedTeams.tsx'))
    validation.add(chunk.fileName)
  const page = source.match(/\/libs\/zzz\/page-([^/]+)\/src\/index\.tsx?$/)?.[1]
  if (!page) continue
  const files = staticImports([chunk.fileName])
  pages.set(page, files)
  for (const file of files) routes.add(file)
}
const home = startup.union(pages.get('home') ?? new Set())
const roster = startup.union(pages.get('characters') ?? new Set())
const savedRoster = roster.union(staticImports(validation))
const entrySize = report('Startup', startup)
report('Startup including Home before release notes', home)
report('Startup including Characters', roster)
report('Startup including Characters with saved targets', savedRoster)
for (const [page, files] of pages)
  if (page !== 'home') report(`After home: ${page}`, files.difference(home))
if (process.argv.includes('--check')) {
  assert(validation.size, 'Missing deferred validation for saved teams')
  for (const page of [
    'home',
    'characters',
    'wengines',
    'discs',
    'settings',
    'optimize',
  ])
    assert(pages.has(page), `Missing lazy route: ${page}`)
  for (const chunk of chunks.values())
    assert(
      !chunk.code.includes(marker),
      `Build environment leaked into ${chunk.fileName}`
    )
  function checkModules(files, pattern, message) {
    for (const file of files)
      for (const id of chunks.get(file).moduleIds)
        assert(!pattern.test(normalizePath(id)), `${message}: ${id} in ${file}`)
  }
  checkModules(
    chunks.keys(),
    /\/zzz\/stats\/src\/mappedStats\/(?:char\/|wengine\/)?index\.ts$/,
    'Bundled the full stat map registry'
  )
  checkModules(
    roster,
    /\/zzz\/svgicons\/src\/icons\/(Stats|Slots)\//,
    'Unrelated equipment icons reached Characters'
  )
  checkModules(
    pages.get('optimize'),
    /\/zzz\/(?:formula-ui\/src\/char\/CharacterEditor|ui\/src\/(?:Wengine\/WengineEditor|Disc\/DiscSwapModal))\.tsx$/,
    'An unopened equipment editor reached Optimize'
  )
  checkModules(
    savedRoster.union(pages.get('optimize')),
    /\/zzz\/stats\/(src\/allStat_gen|Data\/Characters\/[^/]+)\.json$/,
    'Full Agent combat tables reached the roster or shared Optimize code'
  )
  checkModules(
    savedRoster.union(pages.get('optimize')),
    /\/zzz\/(formula\/src\/meta\/(char|wengine)|stats\/src\/mappedStats\/(char|wengine)\/maps)\//,
    'Sheet metadata or stat maps reached team validation or Optimize'
  )
  // Follow each lazy entry through shared chunks. Team formulas can use
  // shared parameters in char/team, but only the owner may load a full map.
  const sheets = new Set()
  for (const chunk of chunks.values()) {
    if (!chunk.isDynamicEntry) continue
    const source = normalizePath(chunk.facadeModuleId ?? '')
    const sheet = source.match(
      /\/zzz\/(formula(?:-ui)?)\/src\/(?:data\/)?(char|wengine)\/sheets\/(\w+)\.tsx?$/
    )
    if (!sheet) continue
    const [, library, kind, key] = sheet
    sheets.add(`${library}/${kind}/${key}`)
    for (const file of staticImports([chunk.fileName])) {
      for (const id of chunks.get(file).moduleIds) {
        const path = normalizePath(id)
        const agent = path.match(
          /\/zzz\/stats\/Data\/Characters\/(\w+)\.json$/
        )?.[1]
        if (agent)
          assert(kind === 'char' && agent === key, `${source} loads ${id}`)
        const data =
          path.match(/\/zzz\/formula\/src\/meta\/(char|wengine)\/(\w+)\//) ??
          path.match(
            /\/zzz\/stats\/src\/mappedStats\/(char|wengine)\/maps\/(\w+)\.ts$/
          )
        if (data)
          assert(data[1] === kind && data[2] === key, `${source} loads ${id}`)
      }
    }
  }
  for (const kind of ['char', 'wengine']) {
    for (const file of readdirSync(
      `../../libs/zzz/formula/src/data/${kind}/sheets`
    )) {
      if (!file.endsWith('.ts')) continue
      for (const library of ['formula', 'formula-ui']) {
        const id = `${library}/${kind}/${file.slice(0, -3)}`
        assert(sheets.has(id), `Missing lazy sheet: ${id}`)
      }
    }
  }
  console.log('Checked lazy formula and UI sheets', sheets.size)
  checkModules(
    home,
    /\/node_modules\/(react-markdown|remark-gfm)\//,
    'Eager release notes parser'
  )
  checkModules(
    home.union(pages.get('settings')).union(savedRoster),
    /\/zzz\/stats\/src\/(allStat|wengineStat)_gen\.json/,
    'Combat stats reached Home, Settings or Characters'
  )
  checkModules(
    home.union(savedRoster),
    /\/libs\/(pando\/engine|game-opt\/engine(?!\/src\/util\.ts$))\//,
    'Formula engine reached Home or Characters'
  )
  checkModules(
    pages.get('wengines'),
    /\/zzz\/stats\/src\/(allStat_gen\.json|mappedStats\/char\/)/,
    'Agent stats reached the W-Engine inventory'
  )
  checkModules(
    savedRoster,
    /\/zzz\/formula\/src\/meta\/formulaCatalog\.ts$/,
    'Saved roster targets loaded calculator tags'
  )
  checkModules(
    savedRoster,
    /\/zzz\/(formula\/src\/calculator\.ts$|stats\/src\/mappedStats\/)/,
    'Eager roster calculator or skill mappings'
  )
  checkModules(
    pages.get('optimize'),
    /\/page-optimize\/src\/Optimize\/index\.tsx$/,
    'Search controls reached Setup before the first tab visit'
  )
  const formulaFiles = [...startup]
    .flatMap((file) => chunks.get(file).moduleIds)
    .map(normalizePath)
    .filter((id) => id.includes('/zzz/formula/src/'))
  assert(
    !formulaFiles.some((id) => /\/(buffs|formulas|calculator)\.ts$/.test(id)),
    'Formula listings, buffs or calculator reached startup'
  )
  checkModules(
    home.union(roster),
    /\/zzz\/formula\/src\/meta\/(formulaCatalog|targetIndex|conditionalCatalog|(?:.*\/)?conditionals)\.ts$/,
    'Saved formula catalog loaded before validation'
  )
  // Exact post-#124 byte counts from docs/zzz-performance.md.
  assert(entrySize.bytes < 951_679, 'Startup raw byte budget exceeded')
  assert(entrySize.gzip < 278_111, 'Startup gzip byte budget exceeded')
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
