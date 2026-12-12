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
const executor =
  generator === 'stats'
    ? require(join(repo, 'libs/zzz/stats/src/executors/gen-stats/executor.ts'))
    : require(
        join(workspace, 'libs/zzz/formula/src/executors/gen-desc/executor.ts')
      )
executor.default({ outputPath }).then(
  ({ success }) => {
    if (!success) throw new Error('Generation failed')
  },
  (err) => {
    console.error('Executor rejected:', err)
    process.exitCode = 1
  }
)
