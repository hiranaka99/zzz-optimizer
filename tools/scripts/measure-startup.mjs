import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { build, normalizePath, version } from 'vite'

// The app's Vite config resolves its static copy targets from this directory.
process.chdir('apps/zzz-frontend')
// A synthetic value catches wholesale environment substitution without
// inspecting or printing any real build-host settings.
const marker = 'zzz-unrelated-environment-value'
process.env.ZZZ_BUILD_TEST = marker
const compareWasm = process.argv.includes('--compare-wasm')
if (compareWasm) delete process.env.ZZZ_WASM
const production = () =>
  build({
    mode: 'production',
    logLevel: 'error',
    build: { write: false, sourcemap: false },
  })
const { output } = await production()
const jsChunks = (output) =>
  new Map(
    output
      .filter((file) => file.type === 'chunk')
      .map((chunk) => [chunk.fileName, chunk])
  )

const chunks = jsChunks(output)

// Follow static imports only. Shared dependencies count once per cold load.
function staticImports(roots, graph = chunks) {
  const files = new Set(roots)
  for (const name of files) {
    for (const imported of graph.get(name).imports) files.add(imported)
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
  modulesByFile.set(name, included)
  sizes.set(name, {
    bytes: Buffer.byteLength(chunk.code),
    gzip: gzipSync(chunk.code, { level: 6 }).length,
  })
  if (process.argv.includes('--check')) continue
  console.log(
    startup.has(name) ? 'initial' : 'deferred',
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
// Home starts the deferred parser in parallel with the release request.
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
  checkModules(home, /\/zzz\/solver\//, 'Search reached startup')
  const html = output.find((file) => file.fileName === 'index.html').source
  const font = output.find((file) =>
    /\/inter-latin-wght-normal-[^/]+\.woff2$/.test(file.fileName)
  )
  assert(font, 'Missing Latin Inter variable font')
  const links = html.match(/<link\b[^>]+>/g)
  const preload = links.find((link) => link.includes(font.fileName))
  assert(
    preload &&
      ['rel="preload"', 'as="font"', 'type="font/woff2"', 'crossorigin'].every(
        (attr) => preload.includes(attr)
      ),
    'Missing Latin Inter preload'
  )
  for (const origin of [
    'https://api.github.com',
    'https://act-webstatic.hoyoverse.com',
  ])
    assert(
      links.some(
        (link) =>
          link.includes('rel="preconnect"') && link.includes(`href="${origin}"`)
      ),
      `Missing preconnect to ${origin}`
    )
  assert(
    !output.some((file) => /\/trap-/.test(file.fileName)),
    'Unused trap artwork emitted'
  )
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
    home,
    /\/zzz\/(?:db-ui\/src\/liveImport\/(?:client|wire)|db\/src\/(?:Database\/liveImport\/(?:reconciliation|snapshot|commit)|lib\/liveImport\/schema))\.ts$/,
    'Live Import reached startup before opt-in'
  )
  checkModules(
    home,
    /\/zzz\/(?:stats\/src\/(?:recommendedDiscs|characterMeta)_gen\.json|db\/src\/Database\/(?:upload|squadImport|slotCopy|untouched|migrateZood|defaultOptConfig|DataManagers\/matchCopies)\.ts|schema\/src\/rejected\.ts)$/,
    'Settings upload, slot copy, or Optimize defaults reached startup'
  )
  checkModules(home, /\/node_modules\/fflate\//, 'Eager backup codec')
  // Shared and manually grouped chunks may have no single facade. Check
  // the actual import targets and the source modules bundled into each.
  const dynamic = new Set(
    [...chunks.values()].flatMap((chunk) => chunk.dynamicImports)
  )
  function deferred(path) {
    const chunk = [...dynamic].find((file) =>
      chunks.get(file).moduleIds.some((id) => normalizePath(id).endsWith(path))
    )
    assert(chunk, `Missing lazy entry: ${path}`)
    return staticImports([chunk])
  }
  deferred('/db-ui/src/liveImport/client.ts')
  deferred('/db/src/Database/liveImport/reconciliation.ts')
  deferred('/common/util/src/lib/gzip.ts')
  const editor = deferred('/formula-ui/src/char/RosterEditor.tsx')
  checkModules(
    editor,
    /\/zzz\/(?:formula-ui\/src\/disc\/sheets|formula\/src\/meta\/disc)\//,
    'Drive Disc documents reached the roster editor'
  )
  checkModules(
    routes.union(editor),
    /\/(DiscSwapModal|WengineSwapModal|WengineEditor|WengineSelectionModal|DupModal|UploadCard)\.tsx$/,
    'Unopened modal reached a route or roster editor'
  )
  for (const [first, second] of [
    ['WengineEditor', 'WengineSelectionModal'],
    ['WengineSelectionModal', 'WengineEditor'],
  ])
    checkModules(
      deferred(`/ui/src/Wengine/${first}.tsx`),
      new RegExp(`/${second}\\.tsx$`),
      `${first} eagerly loads ${second}`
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
    /\/zzz\/stats\/Data\/Characters\/[^/]+\.json$/,
    'Full Agent combat tables reached the roster or shared Optimize code'
  )
  checkModules(
    savedRoster.union(pages.get('optimize')),
    /\/zzz\/(formula\/src\/meta\/(char|wengine|bangboo)|stats\/src\/mappedStats\/(char|wengine|bangboo)\/maps)\//,
    'Sheet metadata or stat maps reached team validation or Optimize'
  )
  const groups = new Map()
  const sheets = new Set()
  const stats = JSON.parse(
    readFileSync('../../libs/zzz/stats/src/wengineStat_gen.json', 'utf8')
  )
  const specialty = (key) => stats.wengine[key].type
  for (const chunk of chunks.values()) {
    for (const moduleId of chunk.moduleIds) {
      const source = normalizePath(moduleId)
      const sheet = source.match(
        /\/zzz\/(formula(?:-ui)?)\/src\/(?:data\/)?(char|wengine|bangboo)\/sheets\/(\w+)\.tsx?$/
      )
      if (!sheet) continue
      const [, library, kind, key] = sheet
      assert(
        dynamic.has(chunk.fileName),
        `Missing dynamic import for ${source}`
      )
      sheets.add(`${library}/${kind}/${key}`)
      if (library === 'formula' && kind === 'wengine') {
        const type = specialty(key)
        assert.equal(
          groups.get(type) ?? chunk.fileName,
          chunk.fileName,
          `Split W-Engine group: ${type}`
        )
        groups.set(type, chunk.fileName)
      } else {
        assert.equal(
          normalizePath(chunk.facadeModuleId ?? ''),
          source,
          `Shared UI, Agent or Bangboo sheet: ${source}`
        )
      }
      for (const file of staticImports([chunk.fileName])) {
        for (const id of chunks.get(file).moduleIds) {
          const path = normalizePath(id)
          const agent = path.match(
            /\/zzz\/stats\/Data\/Characters\/(\w+)\.json$/
          )?.[1]
          if (agent)
            assert(kind === 'char' && agent === key, `${source} loads ${id}`)
          // UI metadata remains per entity. W-Engine stat maps are shared
          // between a formula group and UI sheets for the same specialty.
          const meta = path.match(
            /\/zzz\/formula\/src\/meta\/(char|wengine|bangboo)\/(?!index\.)(\w+)\.ts$/
          )
          if (meta)
            assert(meta[1] === kind && meta[2] === key, `${source} loads ${id}`)
          const data =
            path.match(
              /\/zzz\/stats\/src\/mappedStats\/(char|wengine|bangboo)\/maps\/(\w+)\.ts$/
            ) ??
            path.match(
              /\/zzz\/formula\/src\/data\/(char|wengine|bangboo)\/sheets\/(\w+)\.ts$/
            )
          if (data)
            assert(
              data[1] === kind &&
                (kind === 'wengine'
                  ? specialty(data[2]) === specialty(key)
                  : data[2] === key),
              `${source} loads ${id}`
            )
        }
      }
    }
  }
  assert.deepEqual(
    new Set(groups.keys()),
    new Set(Object.values(stats.wengine).map(({ type }) => type))
  )
  assert.equal(new Set(groups.values()).size, groups.size)
  console.log('Checked W-Engine formula chunks', groups.size)
  for (const kind of ['char', 'wengine', 'bangboo']) {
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
    /\/zzz\/stats\/src\/wengineStat_gen\.json/,
    'Combat stats reached Home, Settings or Characters'
  )
  checkModules(
    home.union(savedRoster),
    /\/libs\/(pando\/engine|game-opt\/engine(?!\/src\/util\.ts$))\//,
    'Formula engine reached Home or Characters'
  )
  checkModules(
    pages.get('wengines'),
    /\/zzz\/stats\/(Data\/Characters|src\/mappedStats\/char)\//,
    'Agent stats reached the W-Engine inventory'
  )
  checkModules(
    pages.get('wengines').union(pages.get('discs')),
    /\/zzz\/assets\/src\/gen\/chars\/(full|select|interknot)\//,
    'Unrelated Agent artwork reached inventory'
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
    !formulaFiles.some((id) => /\/(meta\/\w+\/\w+|calculator)\.ts$/.test(id)),
    'Formula listings, buffs or calculator reached startup'
  )
  checkModules(
    home.union(roster),
    /\/zzz\/formula\/src\/meta\/(formulaCatalog|targetIndex|conditionalCatalog|\w+\/\w+)\.ts$/,
    'Saved formula catalog loaded before validation'
  )
  // Post-#780 baseline after trimming Settings upload/copy and Optimize default
  // tables from startup (796,607 raw / 254,733 gzipped) while keeping
  // intentional startup features (#692, #701, #704, #705, #707, #708, #711,
  // #712, #774/#775).
  assert(entrySize.bytes < 805_000, 'Startup raw byte budget exceeded')
  assert(entrySize.gzip < 258_000, 'Startup gzip byte budget exceeded')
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

function checkSearchAsset(output, wasm) {
  const assets = output.filter((file) => file.fileName.endsWith('.wasm'))
  if (!wasm) {
    assert.equal(assets.length, 0, 'TypeScript build emitted WASM')
    return
  }
  assert.equal(assets.length, 1, 'Expected one external Search WASM asset')
  const [{ fileName, source }] = assets
  const binary = readFileSync(
    '../../libs/zzz/solver/wasm/target/wasm32-unknown-unknown/release/zzz_search.wasm'
  )
  assert(
    binary.equals(Buffer.from(source)),
    'Vite emitted a different WASM binary'
  )
  console.log(fileName, { bytes: binary.length, gzip: gzipSync(binary).length })
  const coordinator = output.find((file) =>
    /\/coordinator-[\w-]+\.js$/.test(file.fileName)
  )
  assert(
    coordinator &&
      Buffer.from(coordinator.source)
        .toString()
        .includes(fileName.split('/').at(-1)),
    'Missing coordinator WASM reference'
  )
}
if (compareWasm || process.argv.includes('--check')) {
  checkSearchAsset(output, process.env.ZZZ_WASM !== '0')
  for (const name of home)
    assert(!chunks.get(name).code.includes('.wasm'), 'Eager WASM reference')
}

// A changed worker URL propagates through Vite's content hashes into
// dynamic imports in the entry. Only these same-length hashes may change.
if (compareWasm) {
  process.env.ZZZ_WASM = '0'
  const { output: typescript } = await production()
  checkSearchAsset(typescript, false)
  const graph = jsChunks(typescript)
  const roots = [...graph.values()].filter(
    (chunk) =>
      chunk.isEntry ||
      normalizePath(chunk.facadeModuleId ?? '').endsWith(
        '/zzz/page-home/src/index.tsx'
      )
  )
  const landing = staticImports(
    roots.map((chunk) => chunk.fileName),
    graph
  )
  const normalize = (code) => code.replace(/-[\w-]{8}\.js\b/g, '-[hash].js')
  const expected = new Set(
    [...home].map((name) => normalize(chunks.get(name).code))
  )
  let bytes = 0
  let gzip = 0
  for (const name of landing) {
    const chunk = graph.get(name)
    bytes += Buffer.byteLength(chunk.code)
    gzip += gzipSync(chunk.code, { level: 6 }).length
    assert(!chunk.code.includes('.wasm'), 'Eager WASM reference')
    assert(
      expected.delete(normalize(chunk.code)),
      `Changed startup chunk: ${name}`
    )
  }
  assert.equal(expected.size, 0, 'Missing startup chunks')
  console.log('Identical startup including Home apart from asset hashes', {
    chunks: landing.size,
    bytes,
    gzip,
  })
}
