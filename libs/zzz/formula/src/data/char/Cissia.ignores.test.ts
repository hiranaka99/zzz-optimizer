import { detach, read } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { toTag, validateFormulaRef } from '../..'
import { defGain, resGain } from '../directIgnore/testIgnoreTable'
import { enemy, ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Cissia'

/** Cissia with her initial Energy Regen set to `regen` */
function cissia(
  regen: number,
  member: Omit<SquadMember, 'key'> = {}
): SquadMember {
  const base = squad([{ key, core: member.core }]).initial(key, 'enerRegen')
  return {
    conds: { venom: 1 },
    ...member,
    key,
    stats: [
      ownBuff.initial.enerRegen.add(regen - base),
      ...(member.stats ?? []),
    ],
  }
}

const hits = {
  Cissia: 'BasicAttackSerpentsKiss_0:standardDmg',
  Ellen: 'standardDmgInst',
  Grace: 'standardDmgInst',
} as const

/** How much Venom raises a non-CRIT direct hit */
function venomGain(source: SquadMember, member: keyof typeof hits = key) {
  const damage = (venom: number) =>
    squad(
      [{ ...source, conds: { venom } }, { key: 'Grace' }, { key: 'Ellen' }],
      [],
      'nonCrit'
    ).formula(member as CharacterKey, hits[member] as never)
  expect(damage(0)).toBeGreaterThan(0)
  return damage(1) / damage(0)
}

// ZZZ 3.4 Core Passive: Fatal Concoction, HakushinData c89ce79,
// character/1521.json#L1478. At Core F: "Electric DMG ignores 6% of enemy DEF.
// If initial Energy Regen is higher than 1.4, for every additional 0.12 above
// that threshold, an additional 1% of the enemy's DEF is ignored, up to a
// maximum of 25%". At Core level 3 (`core: 2`): 4%, 0.68% and 16.92%.
// 1.7 is two and a half steps over 1.4, and 3.68 is the 19 steps to the cap.
// Mindscape 1, #L1588: the DEF ignore "increases to 140% of its original value".
describe('Cissia — squad DEF ignore from initial Energy Regen', () => {
  describe.each([
    {
      name: 'Core F',
      core: 6,
      rows: [
        { regen: 1.2, m0: 0.06, m1: 0.084 },
        { regen: 1.4, m0: 0.06, m1: 0.084 },
        { regen: 1.7, m0: 0.085, m1: 0.119 },
        { regen: 3.68, m0: 0.25, m1: 0.35 },
        { regen: 4.5, m0: 0.25, m1: 0.35 },
      ],
    },
    {
      name: 'Core level 3',
      core: 2,
      rows: [
        { regen: 1.2, m0: 0.04, m1: 0.056 },
        { regen: 1.4, m0: 0.04, m1: 0.056 },
        { regen: 1.7, m0: 0.057, m1: 0.0798 },
        { regen: 3.68, m0: 0.1692, m1: 0.23688 },
        { regen: 4.5, m0: 0.1692, m1: 0.23688 },
      ],
    },
  ])('at $name', ({ core, rows }) => {
    it.each(rows)(
      'ignores $m0 at M0 with $regen Energy Regen',
      ({ regen, m0 }) => {
        expect(venomGain(cissia(regen, { core }))).toBeCloseTo(defGain(m0), 8)
      }
    )

    it.each(rows)(
      'ignores $m1 at M1 with $regen Energy Regen',
      ({ regen, m1 }) => {
        const gain = venomGain(cissia(regen, { core, mindscape: 1 }))
        // Mindscape 1 also ignores 5% Electric RES, see below
        expect(gain / resGain(0.05)).toBeCloseTo(defGain(m1), 8)
      }
    )
  })

  it('ignores Energy Regen gained in combat', () => {
    const plain = cissia(1.7)
    const { enerRegen, enerRegen_ } = ownBuff.combat
    const buffed = cissia(1.7, { stats: [enerRegen.add(1), enerRegen_.add(1)] })
    expect(squad([buffed]).final(key, 'enerRegen')).toBeGreaterThan(
      squad([plain]).final(key, 'enerRegen') + 1
    )
    expect(venomGain(buffed)).toBeCloseTo(defGain(0.085), 8)
  })
})

// Core Passive: "all squad members' Electric DMG". Mindscape 1: "all squad
// members ignore 5% of the target's Electric DMG RES". Grace deals Electric
// DMG and Ellen Ice DMG.
it.each([
  { mindscape: 0, electric: defGain(0.085) },
  { mindscape: 1, electric: defGain(0.119) * resGain(0.05) },
])(
  "Venom at M$mindscape raises teammates' direct Electric hits, not Ice ones",
  ({ mindscape, electric }) => {
    const source = cissia(1.7, { mindscape })
    expect(venomGain(source, 'Grace')).toBeCloseTo(electric, 8)
    expect(venomGain(source, 'Ellen')).toBeCloseTo(1, 8)
  }
)

// Mindscape 1: "all squad members ignore 5% of the target's Electric DMG RES.
// Corrode Bone DMG ignores 10% of the target's Electric DMG RES."
it('Corrode Bone ignores 15% Electric RES in total with Venom at M1', () => {
  const damage = (mindscape: number) =>
    squad(
      [cissia(1.4, { mindscape })],
      [enemy.common.res_.electric.add(0.2)],
      'nonCrit'
    ).formula(key, 'CorrodeBone_0:standardDmg')
  // 1.4 Energy Regen ignores 6% DEF at M0 and 8.4% at M1
  const defIgnored = defGain(0.084) / defGain(0.06)
  expect(damage(1) / damage(0) / defIgnored).toBeCloseTo(0.95 / 0.8, 8)
})

// The same steps as above, with the Energy Regen given as gear gives it
it('raises a saved Optimize target with initial Energy Regen up to the cap', () => {
  const ref = {
    sheet: key,
    name: 'BasicAttackSerpentsKiss_0',
    dim: 'standardDmg',
  } as const
  const saved = validateFormulaRef(JSON.parse(JSON.stringify(ref)))
  expect(saved).toEqual(ref)
  const damage = (regen: number, venom = 1) => {
    // 1.56 Energy Regen without gear at Core F
    const s = squad(
      [
        {
          key,
          conds: { venom },
          stats: [ownBuff.initial.enerRegen_.add(regen / 1.56 - 1)],
        },
      ],
      [],
      'nonCrit'
    )
    expect(s.initial(key, 'enerRegen')).toBeCloseTo(regen, 8)
    const [target] = detach(
      [read({ ...toTag(saved)!, src: key, dst: key })],
      s.calc,
      () => undefined
    )
    const optimized = s.calc.compute(target).val
    expect(optimized / s.formula(key, hits[key])).toBeCloseTo(1, 8)
    return optimized
  }
  const off = damage(1.7, 0)
  expect(damage(1.7) / off).toBeCloseTo(defGain(0.085), 8)
  expect(damage(2.6) / off).toBeCloseTo(defGain(0.16), 8)
  expect(damage(3.68) / off).toBeCloseTo(defGain(0.25), 8)
  expect(damage(4.5) / off).toBeCloseTo(defGain(0.25), 8)
})
