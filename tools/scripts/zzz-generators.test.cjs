const assert = require('node:assert/strict')
const fs = require('node:fs')
const { join, matchesGlob } = require('node:path')
const { test } = require('node:test')
const { fixture } = require('./zzz-generators.cjs')

for (const name of ['stats', 'formula']) {
  test(`${name} reproduces the checked-in bytes without touching identical outputs`, (t) => {
    const f = fixture(name)
    t.after(f.cleanup)
    if (name === 'formula') {
      for (const path of f.files) {
        if (
          matchesGlob(
            path,
            'libs/zzz/formula/src/meta/*/*/{buffs,formulas,conditionals}.ts'
          )
        )
          fs.unlinkSync(f.file(path))
      }
    }
    f.run()
    f.verify()
    f.mark()
    f.run()
    f.verify()
    assert.deepEqual(f.rewritten(), [])
  })

  test(`${name} reports a formatter failure to its caller`, (t) => {
    const f = fixture(name)
    t.after(f.cleanup)
    fs.writeFileSync(f.file('biome.json'), '{ broken')
    assert.throws(f.run, /Executor rejected: [\s\S]*biome\.json/i)
  })
}

test('a change in W-Engine base ATK refreshes both the individual and combined stats', (t) => {
  const f = fixture('stats')
  t.after(f.cleanup)
  f.run()
  f.mark()
  const input = f.file('libs/zzz/dm/HakushinData/weapon/14121.json')
  const weapon = JSON.parse(fs.readFileSync(input))
  weapon.BaseProperty.Value = 47
  fs.writeFileSync(input, JSON.stringify(weapon))
  f.run()
  const individual = join('libs/zzz/stats/Data/Wengine/WeepingCradle.json')
  const combined = join('libs/zzz/stats/src/allStat_gen.json')
  assert.deepEqual(f.rewritten(), [individual, combined].sort())
  assert.equal(require(f.file(individual)).base_statvalue, 47)
  assert.equal(
    require(f.file(combined)).wengine.WeepingCradle.base_statvalue,
    47
  )
})

test('changing a stack limit refreshes the generated conditional', (t) => {
  const f = fixture('formula')
  t.after(f.cleanup)
  const sheet = f.file(
    'libs/zzz/formula/src/data/wengine/sheets/WeepingCradle.ts'
  )
  const source = fs.readFileSync(sheet, 'utf8')
  fs.writeFileSync(
    sheet,
    source.replace(
      'allNumConditionals(key, true, 0, 6)',
      'allNumConditionals(key, true, 0, 5)'
    )
  )
  f.run()
  const meta = f.file(
    'libs/zzz/formula/src/meta/wengine/WeepingCradle/conditionals.ts'
  )
  assert.equal(require(meta).conditionals.stacks.max, 5)
})
