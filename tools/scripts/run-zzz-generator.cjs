// One fresh executor per run, including module initialization and any work
// scheduled at import time. Never launch the old unbounded burst of Biome jobs.
const childProcess = require('node:child_process')
const { EventEmitter } = require('node:events')
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { PassThrough } = require('node:stream')

const [, , workspace, generator] = process.argv
const repo = process.cwd()
process.env.TS_NODE_PROJECT = join(repo, 'tsconfig.base.json')
process.env.NX_WORKSPACE_ROOT = workspace
require('@swc-node/register')
process.chdir(workspace)
if (require('@nx/devkit').workspaceRoot !== workspace)
  throw new Error('Expected an isolated Nx workspace')

const queue = []
let active = 0
const counts = { launches: 0, peak: 0, outstanding: 0 }
const { spawn } = childProcess
childProcess.spawn = (command, args, options) => {
  if (!args?.[0]?.endsWith('biome')) return spawn(command, args, options)
  counts.outstanding = Math.max(counts.outstanding, active + queue.length + 1)
  function start() {
    counts.launches++
    counts.peak = Math.max(counts.peak, ++active)
    const child = spawn(command, args, options)
    child.on('close', () => {
      active--
      queue.shift()?.()
    })
    return child
  }
  if (active < 4) return start()

  // Only legacy excess launches need buffered stdin while awaiting a slot.
  const job = Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    stderr: new PassThrough(),
  })
  queue.push(() => {
    const child = start()
    job.stdin.pipe(child.stdin)
    child.stdout.pipe(job.stdout)
    child.stderr.pipe(job.stderr)
    child.on('error', (err) => job.emit('error', err))
    child.on('close', (code) => job.emit('close', code))
  })
  return job
}
process.on('exit', () => writeFileSync('counts.json', JSON.stringify(counts)))

const outputPath = 'libs/zzz/formula/src/meta'
if (generator === 'hakushin') {
  const responses = {
    'character.json': { 1011: { en: 'Anby', zh: '安比' } },
    'en/character/1011.json': { level_exp: [{ hp_max: 42 }] },
    'equipment.json': { 31000: { en: { name: 'Woodpecker Electro' } } },
    'en/equipment/31000.json': { name: 'Woodpecker Electro' },
    'weapon.json': {},
    'bangboo.json': {},
    'monster.json': {},
    'en/noun.json': { 1: { name: 'Windbloom' } },
  }
  globalThis.fetch = async (url) => {
    const key = new URL(url).pathname.split('/').slice(3).join('/')
    if (!Object.hasOwn(responses, key))
      throw new Error(`Unexpected URL: ${url}`)
    return Response.json(responses[key])
  }
}
const executors = {
  assets: 'assets/src/executors/gen-assets',
  hakushin: 'dm/src/executors/gen-hakushin',
  stats: 'stats/src/executors/gen-stats',
  formula: 'formula/src/executors/gen-desc',
  locale: 'dm-localization/src/executors/gen-locale',
  'assets-data': 'assets-data/src/executors/gen-assets-data',
}
const root = generator === 'formula' ? workspace : repo
const executor = require(
  join(root, 'libs/zzz', executors[generator], 'executor.ts')
)
executor.default({ outputPath, fetchAssets: 'local' }).then(
  ({ success }) => {
    if (!success) throw new Error('Generation failed')
  },
  (err) => {
    console.error('Executor rejected:', err)
    process.exitCode = 1
  }
)
