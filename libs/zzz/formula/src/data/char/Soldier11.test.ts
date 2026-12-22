import { fireRes, resGain } from '../directIgnore/testIgnoreTable'
import { formulas } from '../testFormulas'
import { own, ownBuff } from '../util'
import { expectEnhancedFlatDmg } from './testEnhancedAttacks'
import { type SquadMember, squad } from './testSquad'

const key = 'Soldier11'
type Build = Omit<SquadMember, 'key'>

const hits = (ability: string, ...indices: number[]) =>
  indices.map((index) => `${ability}_${index}`)

const fifthHits = hits('BasicAttackFireSuppression', 4, 5, 6)
const fireSuppression = [
  ...hits('BasicAttackFireSuppression', 0, 1, 2, 3),
  ...fifthHits,
  ...hits('DashAttackFireSuppression', 0),
]
const baseKit = [
  ...hits('BasicAttackWarmupSparks', 0, 1, 2, 3),
  ...hits('BasicAttackFireSuppression', 0, 1, 2, 3),
]
const enhancedHits = [...fifthHits, ...hits('BasicAttackFireAssault', 0)]

/** Every skill hit, `[ability]_[index]`, but the Defensive Assist's 0 DMG ones */
const allHits = Object.keys(formulas[key]).flatMap(
  (name) => name.match(/^(?!DefensiveAssist)(\w+):standardDmg$/)?.[1] ?? []
)

const dmg = (build: Build, hit: string) =>
  squad([{ key, potential: 1, ...build }]).formula(key, `${hit}:standardDmg`)

/** A hit's DMG Bonus, from how much another 100% raises its DMG */
function dmgBonus(build: Build, hit: string) {
  const stats = [ownBuff.combat.common_dmg_.add(1)]
  return 1 / (dmg({ ...build, stats }, hit) / dmg(build, hit) - 1) - 1
}

// Skills 1041024 to 1041027 are only listed for Potential 104100-104105:
// HakushinData c89ce79, character/1041.json:600-677 and 838-891
describe('Soldier 11 enhanced-only hits', () => {
  const dimensions = ['anomBuildup', 'dazeBuildup', 'standardDmg'] as const

  it.each([0, 1, 6])(
    'are available only from Potential Lv. 1 (Lv. %i)',
    (potential) => {
      const soldier11 = squad([{ key, potential }])
      const listed = soldier11.calc
        .withTag({ src: key, dst: key })
        .listFormulas(own.listing.formulas)
      const listedDimensions = (hit: string) =>
        listed.flatMap(({ tag }) => (tag.name === hit ? tag.q! : [])).sort()
      for (const hit of baseKit)
        expect(listedDimensions(hit), hit).toEqual(dimensions)
      for (const hit of enhancedHits) {
        expect(listedDimensions(hit), hit).toEqual(potential ? dimensions : [])
        const damage = soldier11.formula(key, `${hit}:standardDmg`)
        if (potential) expect(damage, hit).toBeGreaterThan(0)
        else
          for (const q of dimensions)
            expect(soldier11.formula(key, `${hit}:${q}`), `${hit}:${q}`).toBe(0)
      }
    }
  )

  it('take flat DMG once, and only when unlocked', () => {
    expectEnhancedFlatDmg(key, ['BasicAttackFireAssault_0'])
    // The Core Passive also raises the flat DMG of Fire Suppression hits
    const gain = (hit: string, potential: number) => {
      const stats = [ownBuff.combat.flat_dmg.add(100)]
      return dmg({ potential, stats }, hit) - dmg({ potential }, hit)
    }
    for (const hit of fifthHits) {
      expect(gain(hit, 0), hit).toBe(0)
      expect(gain(hit, 1), hit).toBeCloseTo(
        gain('BasicAttackFireSuppression_0', 1),
        8
      )
    }
  })
})

// 35% at Core 0 and 70% at Core F:
// HakushinData c89ce79, character/1041.json:1781 and 1865
it.each([
  [0, 0.35],
  [6, 0.7],
])('Core %i gives only Fire Suppression hits %d DMG Bonus', (core, bonus) => {
  for (const hit of allHits)
    expect(dmgBonus({ core }, hit), hit).toBeCloseTo(
      fireSuppression.includes(hit) ? bonus : 0,
      8
    )
})

// "Basic Attack, Dash Attack, and Dodge Counter DMG increases by 3%, up to 12
// stacks": HakushinData c89ce79, character/1041.json:1891
describe('Soldier 11 Mindscape 2', () => {
  const covered = [
    ...baseKit,
    ...enhancedHits,
    ...hits('DashAttackBlazingFire', 0),
    ...hits('DashAttackFireSuppression', 0),
    ...hits('DodgeCounterBackdraft', 0),
  ]

  it.each([
    { mindscape: 1, m2_stacks: 12, bonus: 0 },
    { mindscape: 2, m2_stacks: 1, bonus: 0.03 },
    { mindscape: 2, m2_stacks: 12, bonus: 0.36 },
  ])(
    'at Mindscape $mindscape, $m2_stacks stacks give only Basic Attacks, Dash Attacks and Dodge Counters $bonus DMG Bonus',
    ({ mindscape, m2_stacks, bonus }) => {
      expect(covered).toHaveLength(15)
      expect(allHits).toEqual(expect.arrayContaining(covered))
      for (const hit of allHits) {
        const [none, stacked] = [0, m2_stacks].map((m2_stacks) =>
          dmgBonus({ mindscape, conds: { m2_stacks } }, hit)
        )
        expect(stacked - none, hit).toBeCloseTo(
          covered.includes(hit) ? bonus : 0,
          8
        )
      }
    }
  )
})

// HakushinData c89ce79, character/1041.json:1915
it.each([
  [5, 0],
  [6, 0.25],
])(
  'Charge gives only Fire Suppression hits RES ignore at Mindscape %i: %d',
  (mindscape, resIgn_) => {
    for (const hit of allHits) {
      const [off, on] = [0, 1].map((charge_consumed) =>
        dmg({ mindscape, conds: { charge_consumed } }, hit)
      )
      expect(on / off, hit).toBeCloseTo(
        fireSuppression.includes(hit) ? resGain(resIgn_, fireRes) : 1,
        8
      )
    }
  }
)
