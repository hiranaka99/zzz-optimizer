import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { describe, expect, it } from 'vitest'
import { squad } from './testSquad'

const key = 'Pulchra'

const squadWith = (
  mindscape: number,
  mates: readonly CharacterKey[],
  binding_trap: number
) =>
  squad([
    { key, mindscape, conds: { binding_trap } },
    ...mates.map((mate) => ({ key: mate })),
  ])

/** The values of Pulchra and her squad that Binding Trap can change */
const squadStats = (
  mindscape: number,
  mates: readonly CharacterKey[],
  binding_trap: number
) => {
  const { final, formula } = squadWith(mindscape, mates, binding_trap)
  const members: CharacterKey[] = [key, ...mates]
  return {
    aftershock: formula(
      key,
      'SpecialAttackRendingClawNightmareShadow_0:standardDmg'
    ),
    // Basic Attack DMG, which isn't Aftershock DMG
    basic: formula(key, 'BasicAttackSwiftStrike_0:standardDmg'),
    crit_: final(key, 'crit_'),
    /** DMG Bonus to all damage types of each member */
    common_dmg_: members.map((member) => final(member, 'common_dmg_')),
  }
}

/** DMG of Miyabi's Shimotsuki, in a squad with `mates` */
const shimotsuki = (
  mindscape: number,
  mates: readonly CharacterKey[],
  binding_trap: number
) =>
  squadWith(mindscape, ['Miyabi', ...mates], binding_trap).formula(
    'Miyabi',
    'BasicAttackShimotsuki_0:standardDmg'
  )

// "When another character in your squad is an Attack or Rupture character or
// shares the same Faction". Binding Trap comes from this ability, so M1 and M6
// need the same squad:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1351.json#L1392
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/PulchraAbility/Pulchra_MathSkill.json#L15-L28
describe('Pulchra — Binding Trap without a qualifying teammate', () => {
  it.each<{ mates: CharacterKey[] }>([
    { mates: [] },
    { mates: ['Miyabi'] },
    { mates: ['Miyabi', 'Rina'] },
  ])('adds nothing with $mates', ({ mates }) => {
    for (const mindscape of [0, 1, 6]) {
      const off = squadStats(mindscape, mates, 0)
      expect(off.aftershock).toBeGreaterThan(0)
      expect(off.crit_).toBeCloseTo(0.05, 8)
      expect(squadStats(mindscape, mates, 1), `M${mindscape}`).toEqual(off)
    }
  })

  it.each([[[]], [['Rina']]] as const)(
    "at M6 with %j, leaves Miyabi's Shimotsuki at its M5 value",
    (mates) => {
      const m5 = shimotsuki(5, mates, 1)
      expect(m5).toBeGreaterThan(0)
      expect(shimotsuki(6, mates, 1) / m5).toBeCloseTo(1, 6)
    }
  )
})

describe('Pulchra — Binding Trap with a qualifying teammate', () => {
  describe.each<{ mate: CharacterKey; by: string }>([
    { mate: 'Billy', by: 'Attack' },
    { mate: 'Yixuan', by: 'Rupture' },
    { mate: 'Piper', by: 'Sons of Calydon' },
    { mate: 'Lucy', by: 'Sons of Calydon' },
  ])('$mate ($by)', ({ mate }) => {
    it('at M0, adds 30% DMG Bonus to Aftershock DMG only', () => {
      const off = squadStats(0, [mate], 0)
      const on = squadStats(0, [mate], 1)
      expect(off.aftershock).toBeGreaterThan(0)
      expect(on.aftershock / off.aftershock).toBeCloseTo(1.3, 6)
      expect(on.basic / off.basic).toBeCloseTo(1, 6)
      expect(on.crit_).toBeCloseTo(off.crit_, 8)
    })

    it('at M1, adds 10% CRIT Rate', () => {
      expect(squadStats(1, [mate], 0).crit_).toBeCloseTo(0.05, 8)
      expect(squadStats(1, [mate], 1).crit_).toBeCloseTo(0.15, 8)
    })

    it('at M6, adds 30% DMG Bonus to the squad only while it is on', () => {
      const off = squadStats(6, [mate], 0)
      const on = squadStats(6, [mate], 1)
      expect(off.crit_).toBeCloseTo(0.05, 8)
      expect(on.crit_).toBeCloseTo(0.15, 8)
      off.common_dmg_.forEach((dmg_, i) => {
        expect(on.common_dmg_[i] - dmg_).toBeCloseTo(0.3, 8)
      })
      expect(off.common_dmg_).toEqual(squadStats(5, [mate], 0).common_dmg_)
    })
  })

  // "Binding Trap effect now also applies to all damage types":
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1351.json#L1441
  it("at M6 with Lucy, adds 30% DMG Bonus to Miyabi's Shimotsuki only while it is on", () => {
    const m5 = shimotsuki(5, ['Lucy'], 1)
    expect(m5).toBeGreaterThan(0)
    expect(shimotsuki(6, ['Lucy'], 0) / m5).toBeCloseTo(1, 6)
    // Miyabi's Additional Ability already gives this hit 60% DMG Bonus with Lucy:
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1091.json#L1709
    expect(shimotsuki(6, ['Lucy'], 1) / m5).toBeCloseTo(1.9 / 1.6, 6)
  })
})
