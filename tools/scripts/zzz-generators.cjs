const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')

const patterns = {
  stats: [
    'libs/zzz/dm/src/dm/**/*.json',
    'libs/zzz/stats/Data/**/*.json',
    'libs/zzz/stats/src/allStat_gen.json',
  ],
  formula: ['libs/zzz/formula/src/meta/**/*.ts'],
}

function fixture(generator) {
  const workspace = fs.mkdtempSync(join(fs.realpathSync(tmpdir()), 'zzz-gen-'))
  const file = (path) => join(workspace, path)
  fs.writeFileSync(file('nx.json'), '{}')
  fs.symlinkSync(
    join(process.cwd(), 'node_modules'),
    file('node_modules'),
    'junction'
  )
  const source =
    generator === 'stats' ? 'libs/zzz/dm/HakushinData' : 'libs/zzz/formula/src'
  for (const path of ['biome.json', '.editorconfig', '.gitignore', source])
    fs.cpSync(path, file(path), { recursive: true })

  const files = fs.globSync(patterns[generator]).sort()
  // The catalog is imported during generation. Seed the metadata tree with
  // canonical Git bytes even on a checkout using core.autocrlf.
  if (generator === 'formula')
    for (const path of files)
      fs.writeFileSync(
        file(path),
        fs.readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
      )
  function run() {
    const start = performance.now()
    execFileSync(
      process.execPath,
      [join(__dirname, 'run-zzz-generator.cjs'), workspace, generator],
      { stdio: 'pipe' }
    )
    const ms = Math.round(performance.now() - start)
    const counts = JSON.parse(fs.readFileSync(file('counts.json')))
    return { ms, ...counts }
  }
  function verify() {
    assert.deepEqual(
      fs.globSync(patterns[generator], { cwd: workspace }).sort(),
      files
    )
    const hash = createHash('sha256')
    for (const path of files) {
      const actual = fs.readFileSync(file(path))
      const expected = fs.readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
      assert.ok(actual.equals(Buffer.from(expected)), path)
      hash.update(actual)
    }
    return hash.digest('hex')
  }
  function mark() {
    for (const path of files) fs.utimesSync(file(path), 1, 1)
  }
  const rewritten = () =>
    files.filter((path) => fs.statSync(file(path)).mtimeMs !== 1000)
  const cleanup = () => fs.rmSync(workspace, { recursive: true, force: true })
  return { run, verify, mark, rewritten, cleanup, file, files }
}

module.exports = { fixture }

if (require.main === module) {
  for (const name of Object.keys(patterns)) {
    const f = fixture(name)
    try {
      const times = []
      for (let i = 0; i < 9; i++) {
        if (i || name === 'formula') f.mark()
        const result = f.run()
        const hash = f.verify()
        if (i >= 2) times.push(result.ms)
        console.log(name, i, {
          ...result,
          writes: f.rewritten().length,
          files: f.files.length,
          hash,
        })
      }
      console.log(name, 'median ms', times.sort((a, b) => a - b)[3])
    } finally {
      f.cleanup()
    }
  }
}
