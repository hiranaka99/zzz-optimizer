const assert = require('node:assert/strict')
const fs = require('node:fs')
const { join, matchesGlob } = require('node:path')
const { test } = require('node:test')
const { fixture } = require('./zzz-generators.cjs')

test('data mining loads only the requested Hakushin map and caches it', (t) => {
  const f = fixture('hakushin')
  t.after(f.cleanup)
  const previous = process.env
  process.env = {
    ...previous,
    NX_WORKSPACE_ROOT: f.file(''),
    TS_NODE_PROJECT: join(process.cwd(), 'tsconfig.base.json'),
  }
  t.after(() => {
    process.env = previous
  })
  const unregister = require('@swc-node/register/register').register()
  t.after(unregister)
  const dm = require('../../libs/zzz/dm/src/index.ts')
  fs.mkdirSync(dm.HAKUSHIN_PATH, { recursive: true })
  const path = join(dm.HAKUSHIN_PATH, 'noun.json')
  fs.writeFileSync(path, '{"1":{"Name":"Windbloom","Desc":"A charge"}}')
  assert.deepEqual(dm.getTooltipJSONData(), {
    1: { name: 'Windbloom', desc: 'A charge' },
  })
  fs.unlinkSync(path)
  assert.equal(dm.getTooltipJSONData()[1].name, 'Windbloom')
})

for (const name of [
  'stats',
  'formula',
  'locale',
  'assets-data',
  'hakushin',
  'assets',
]) {
  const launches = name === 'locale' || name === 'assets-data' ? 0 : 1
  test(`${name} reproduces the expected bytes without touching identical outputs`, (t) => {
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
    const first = f.run()
    f.verify()
    assert.equal(first.launches, launches)
    f.mark()
    assert.equal(f.run().launches, launches)
    f.verify()
    assert.deepEqual(f.rewritten(), [])
  })

  if (!launches) continue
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
  const combined = join('libs/zzz/stats/src/wengineStat_gen.json')
  assert.deepEqual(f.rewritten(), [individual, combined].sort())
  assert.equal(require(f.file(individual)).base_statvalue, 47)
  assert.equal(
    require(f.file(combined)).wengine.WeepingCradle.base_statvalue,
    47
  )
})

test("a change in Snap's DMG increase refreshes both the individual and combined stats", (t) => {
  const f = fixture('stats')
  t.after(f.cleanup)
  f.run()
  f.mark()
  const input = f.file('libs/zzz/dm/HakushinData/bangboo/54015.json')
  const bangboo = JSON.parse(fs.readFileSync(input))
  bangboo.Skill.A.Level[10].Param = '12%|22s'
  fs.writeFileSync(input, JSON.stringify(bangboo))
  f.run()
  const individual = join('libs/zzz/stats/Data/Bangboo/Snap.json')
  const combined = join('libs/zzz/stats/src/bangbooStat_gen.json')
  assert.deepEqual(f.rewritten(), [individual, combined].sort())
  assert.deepEqual(
    require(f.file(individual)).activeSkill.at(-1).params,
    [0.12, 22]
  )
  assert.equal(
    require(f.file(combined)).bangboo.Snap.activeSkillParams[0][10],
    0.12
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
