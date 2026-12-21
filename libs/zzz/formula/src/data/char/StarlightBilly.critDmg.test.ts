import { formulas } from '../testFormulas'
import { conditionalEntries } from '../util'
import { squad } from './testSquad'

const key = 'StarlightBilly' as const
type Hit = keyof (typeof formulas)[typeof key] & string
type Conds = Record<string, number>

const hits = Object.keys(formulas[key]).filter((name) =>
  name.endsWith(':sheerDmg')
) as Hit[]
const teammateHit = 'BasicAttackThunderbolt_0:standardDmg'

/** Starlight - Billy and Anby, with every hit a CRIT */
const build = (
  conds: Conds = {},
  { core = 6, mindscape = 0 }: { core?: number; mindscape?: number } = {}
) => squad([{ key, core, mindscape, conds }, { key: 'Anby' }], [], 'crit')
type Build = ReturnType<typeof build>

/** Every hit of Billy's that deals DMG has the CRIT DMG `critDmg_` */
function expectCritDmg(on: Build, off: Build, critDmg_: number) {
  expect(on.final(key, 'crit_dmg_')).toBeCloseTo(critDmg_)
  let compared = 0
  for (const hit of hits) {
    const plain = off.formula(key, hit)
    if (!plain) continue
    compared++
    // `off` has the 50% every Agent starts with
    expect(on.formula(key, hit) / plain, hit).toBeCloseTo((1 + critDmg_) / 1.5)
  }
  expect(compared).toBeGreaterThan(10)
}

function expectTeammateUnchanged(on: Build, off: Build) {
  expect(on.final('Anby', 'crit_dmg_')).toBeCloseTo(
    off.final('Anby', 'crit_dmg_')
  )
  expect(off.formula('Anby', teammateHit)).toBeGreaterThan(0)
  expect(on.formula('Anby', teammateHit)).toBeCloseTo(
    off.formula('Anby', teammateHit)
  )
}

// ZZZ 3.4 text, HakushinData c89ce79, character/1531.json:1580 (Core Passive)
// and :1690 (Mindscapes). Expected values are the text's.
describe('Starlight - Billy: CRIT DMG from Drive Suppression', () => {
  it('ignores the removed placeholder settings', () => {
    const savedBuild = (conds?: Conds) =>
      squad(
        [{ key, mindscape: 6, conds }, { key: 'Anby' }],
        [
          conditionalEntries('enemy', key, null)('isStunned', 1),
          conditionalEntries('enemy', 'Anby', null)('isStunned', 1),
        ]
      )
    const plain = savedBuild()
    const old = savedBuild({
      boolConditional: 1,
      listConditional: 1,
      numConditional: 2,
    })
    for (const member of [key, 'Anby'] as const)
      expect(old.final(member, 'common_dmg_')).toBeCloseTo(0)
    expect(plain.formula(key, 'sheerDmgInst')).toBeGreaterThan(0)
    expect(old.formula(key, 'sheerDmgInst')).toBeCloseTo(
      plain.formula(key, 'sheerDmgInst')
    )
    // Standard DMG would show a change to the enemy's DEF
    expect(plain.formula('Anby', 'standardDmgInst')).toBeGreaterThan(0)
    expect(old.formula('Anby', 'standardDmgInst')).toBeCloseTo(
      plain.formula('Anby', 'standardDmgInst')
    )
  })

  describe('Core Passive', () => {
    it.each([
      [0, 0.45],
      [1, 0.53],
      [2, 0.6],
      [3, 0.68],
      [4, 0.75],
      [5, 0.83],
      [6, 0.9],
    ])(
      "at Core level %i adds %f to all of Billy's hits, not his teammate's",
      (core, bonus) => {
        const off = build({}, { core })
        const on = build({ driveSuppression: 1 }, { core })
        expect(off.final(key, 'crit_dmg_')).toBeCloseTo(0.5)
        expectCritDmg(on, off, 0.5 + bonus)
        expectTeammateUnchanged(on, off)
      }
    )
  })

  describe('Mindscape 4', () => {
    it.each([
      [0, 0],
      [1, 0.08],
      [2, 0.16],
    ])(
      "at %i stacks adds %f to all of Billy's hits, on top of the Core Passive's",
      (m4Stacks, bonus) => {
        const off = build({}, { mindscape: 4 })
        const m4 = build({ m4Stacks }, { mindscape: 4 })
        const both = build({ m4Stacks, driveSuppression: 1 }, { mindscape: 4 })
        expectCritDmg(m4, off, 0.5 + bonus)
        expectCritDmg(both, off, 0.5 + 0.9 + bonus)
        expectTeammateUnchanged(both, off)
      }
    )

    it('does nothing below Mindscape 4', () => {
      const off = build({}, { mindscape: 3 })
      expectCritDmg(build({ m4Stacks: 2 }, { mindscape: 3 }), off, 0.5)
    })
  })
})
