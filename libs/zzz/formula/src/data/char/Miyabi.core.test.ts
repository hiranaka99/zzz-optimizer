import { describe, expect, it } from 'vitest'
import {
  conditionalEntries,
  discTagMapNodeEntries,
  ownBuff,
  validateFormulaRef,
} from '../..'
import { listedTargetValue } from './listedTargetValue'
import { type SquadMember, squad, squadCalculator } from './testSquad'

const key = 'Miyabi'

// ZZZ 3.4: "All units accumulate 14% more Anomaly Buildup against enemies
// under the Frostburn state", rising to 20% at Core F.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1091.json#L1708
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1091.json#L1792
it.each([
  [0, 0.14],
  [3, 0.17],
  [6, 0.2],
])(
  'raises the squad’s Anomaly Buildup against Frostburn at Core %i by %f',
  (core, bonus) => {
    const members = (frostburn: number) =>
      squad([{ key, core, conds: { frostburn } }, { key: 'Evelyn' }])
    const off = members(0)
    const on = members(1)
    for (const member of [key, 'Evelyn'] as const) {
      expect(off.final(member, 'anomBuildup_'), member).toBe(0)
      expect(on.final(member, 'anomBuildup_'), member).toBeCloseTo(bonus, 8)
      const buildup = 'anomalyBuildupInst'
      expect(
        on.formula(member, buildup) / off.formula(member, buildup),
        member
      ).toBeCloseTo(1 + bonus, 8)
    }
  }
)

// A direct hit: see `core_frostburnBreak_dmg` in `sheets/Miyabi.ts`
describe('Frostburn - Break', () => {
  const frostburnBreak = 'core_frostburnBreak_dmg'
  // A direct Ice hit with no buffs of its own below M2
  const kazahana = 'BasicAttackKazahana_2'
  const anomaly = 'anomalyDmgInst'

  type Setup = { member?: Omit<SquadMember, 'key'>; mates?: SquadMember[] }
  const damage = ({ member, mates = [] }: Setup = {}) => {
    const calc = squadCalculator([{ key, ...member }, ...mates])
    return (name: string) => listedTargetValue(calc, key, name)
  }
  const gain = (off: Setup, on: Setup) => {
    const [before, after] = [damage(off), damage(on)]
    return (name: string) => {
      expect(before(name), name).toBeGreaterThan(0)
      return after(name) / before(name)
    }
  }

  // 16% to Anomaly DMG, in `OnBuffDamageBeingHit` with `AbnormalDamage`:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1331.json#L1836
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_Talent_01.json#L147-L171
  it('takes no Anomaly DMG bonus from Vivian’s M1', () => {
    const vivian = (prophecy: number): Setup => ({
      mates: [{ key: 'Vivian', mindscape: 1, conds: { prophecy } }],
    })
    const ratio = gain(vivian(0), vivian(1))
    expect(ratio(anomaly)).toBeCloseTo(1.16, 8)
    expect(ratio(frostburnBreak)).toBeCloseTo(1, 8)
  })

  // 0.2% Anomaly DMG per Anomaly Mastery above 100, up to 20%, and 1.3 times
  // that at M1, in `OnBuffDamageHitOther` with `AbnormalDamage`:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1411.json#L1733
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1411.json#L1836
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_MathSkill.json#L165-L257
  it.each([
    [0, 1.2],
    [1, 1.26],
  ])(
    'takes no Anomaly DMG bonus from Yuzuha at M%i, only her squad buffs',
    (mindscape, anomalyBonus) => {
      const yuzuha = (tanuki_wish: number): Setup => ({
        mates: [
          {
            key: 'Yuzuha',
            mindscape,
            // At least 200 Anomaly Mastery, for the full bonus
            stats: [ownBuff.initial.anomMas.add(200)],
            conds: { tanuki_wish },
          },
        ],
      })
      const ratio = gain(yuzuha(0), yuzuha(1))
      // Tanuki Wish also gives the squad ATK and DMG
      expect(ratio(kazahana)).toBeGreaterThan(1)
      expect(ratio(anomaly) / ratio(kazahana)).toBeCloseTo(anomalyBonus, 8)
      expect(ratio(frostburnBreak)).toBeCloseTo(ratio(kazahana), 8)
    }
  )

  // 16% to Anomaly DMG, in `OnBuffDamageHitOther` with `AbnormalDamage`:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/equipment/33800.json#L5
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Suit_Ability_50433800.json#L60-L103
  it('takes no Anomaly DMG bonus from 4-piece Notes From the Chained', () => {
    const notes = (triggersFreeze: number): Setup => ({
      member: {
        stats: [
          ...discTagMapNodeEntries({}, { NotesFromTheChained: 4 }),
          conditionalEntries(
            'NotesFromTheChained',
            key,
            null
          )('triggersFreeze', triggersFreeze),
        ],
      },
    })
    const ratio = gain(notes(0), notes(1))
    expect(ratio(anomaly)).toBeCloseTo(1.16, 8)
    expect(ratio(frostburnBreak)).toBeCloseTo(1, 8)
  })

  // 10% to Anomaly DMG in Phase Flow, for `AbnormalDamage` only:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1581.json#L1795
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/RemielleOrigin_Talent_01.json#L439-L456
  it('takes no Anomaly DMG bonus from Remielle’s M1', () => {
    const remielle = (phaseFlow: number): Setup => ({
      mates: [{ key: 'Remielle', mindscape: 1, conds: { phaseFlow } }],
    })
    const ratio = gain(remielle(0), remielle(1))
    // Phase Flow also gives general bonuses
    expect(ratio(anomaly) / ratio(kazahana)).toBeCloseTo(1.1, 8)
    expect(ratio(frostburnBreak)).toBeCloseTo(ratio(kazahana), 8)
  })

  const { combat } = ownBuff
  it.each([
    ['Ice DMG Bonus', combat.dmg_.ice.add(0.2)],
    ['general DMG Bonus', combat.common_dmg_.add(0.2)],
    ['direct DMG bonuses', combat.direct_dmg_.add(0.2)],
    ['ATK', combat.atk_.add(0.2)],
  ])('takes %s', (_, buff) => {
    expect(gain({}, { member: { stats: [buff] } })(frostburnBreak)).toBeCloseTo(
      1.2,
      8
    )
  })

  it('can CRIT', () => {
    const crit = (mode: 'nonCrit' | 'crit') =>
      listedTargetValue(
        squadCalculator([{ key }], [], mode),
        key,
        frostburnBreak
      )
    // 50% base CRIT DMG
    expect(crit('crit') / crit('nonCrit')).toBeCloseTo(1.5, 8)
  })

  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1091.json#L1830
  it('gains 30% from M4', () => {
    // M2 raises CRIT Rate, so start from M3
    const ratio = gain(
      { member: { mindscape: 3 } },
      { member: { mindscape: 4 } }
    )
    expect(ratio(frostburnBreak)).toBeCloseTo(1.3, 8)
    expect(ratio(anomaly)).toBeCloseTo(1, 8)
  })

  // Saved targets hold no damage type of their own hit
  it('keeps resolving saved Optimize targets', () => {
    const target = { sheet: key, name: frostburnBreak, dim: 'standardDmg' }
    expect(validateFormulaRef(target)).toEqual(target)
  })
})
