import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import { ownBuff } from '../util'
import { squad } from './testSquad'

const key = 'Nekomata'
const exSpecial = 'EXSpecialAttackSuperSurpriseAttack_0:standardDmg'

/**
 * How much the Additional Ability multiplies the DMG of Nekomata's `target`
 * @param dmg_ Extra DMG Bonus
 */
function gain(
  mate: CharacterKey,
  potential: number,
  target: Parameters<ReturnType<typeof squad>['formula']>[1],
  { stacks = 2, dmg_ = 0 } = {}
) {
  const damage = (assaults_inflicted: number) =>
    squad([
      {
        key,
        potential,
        stats: [ownBuff.combat.common_dmg_.add(dmg_)],
        conds: { assaults_inflicted },
      },
      { key: mate },
    ]).formula(key, target)
  const off = damage(0)
  expect(off).toBeGreaterThan(0)
  return damage(stacks) / off
}

// Potential Lv. 0: "When another character in your squad shares the same
// Attribute or Faction". From Potential Lv. 1: "When another character in your
// squad is a Support character, or shares the same attribute or Faction":
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1021.json#L1551
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1021.json#L1628
it.each([
  // Support, Ether and from the Stars of Lyra
  { mate: 'AstraYao', potential: 0, expected: 1 },
  { mate: 'AstraYao', potential: 1, expected: 1.7 },
  { mate: 'AstraYao', potential: 6, expected: 1.7 },
  // Physical alone, then Cunning Hares alone
  { mate: 'Piper', potential: 0, expected: 1.7 },
  { mate: 'Piper', potential: 1, expected: 1.7 },
  { mate: 'Anby', potential: 0, expected: 1.7 },
  { mate: 'Anby', potential: 1, expected: 1.7 },
  // Nicole is a Support character from the Cunning Hares
  { mate: 'Nicole', potential: 0, expected: 1.7 },
  { mate: 'Nicole', potential: 1, expected: 1.7 },
  // None of the three
  { mate: 'Ellen', potential: 0, expected: 1 },
  { mate: 'Ellen', potential: 6, expected: 1 },
] as const)(
  'multiplies EX Special Attack DMG by $expected with $mate at Potential Lv. $potential',
  ({ mate, potential, expected }) => {
    expect(gain(mate, potential, exSpecial)).toBeCloseTo(expected, 6)
  }
)

const phantom = 'DodgeCounterPhantomClaws_0:standardDmg'
const fluffy = 'DodgeCounterFluffyPiercingClaw_0:standardDmg'

// The base ability only buffs `ExSp` hits, the enhanced one `Counter` or `ExSp`:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/TsubakiAbility/Tsubaki_MathSkill.json#L125-L140
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Tsubaki_MathSkill_Awaken.json#L84-L110
it.each([
  { target: phantom, mate: 'Billy', potential: 0, expected: 1 },
  { target: phantom, mate: 'Billy', potential: 1, expected: 1.7 },
  { target: phantom, mate: 'Billy', potential: 6, expected: 1.7 },
  { target: fluffy, mate: 'Billy', potential: 1, expected: 1.7 },
  { target: fluffy, mate: 'Billy', potential: 6, expected: 1.7 },
  { target: fluffy, mate: 'AstraYao', potential: 1, expected: 1.7 },
  { target: fluffy, mate: 'Ellen', potential: 6, expected: 1 },
] as const)(
  'multiplies $target by $expected with $mate at Potential Lv. $potential',
  ({ target, mate, potential, expected }) => {
    expect(gain(mate, potential, target)).toBeCloseTo(expected, 6)
  }
)

it.each([exSpecial, fluffy] as const)(
  'adds its stacks to the other DMG Bonus of %s',
  (target) => {
    expect(gain('Billy', 1, target, { stacks: 1 })).toBeCloseTo(1.35, 6)
    expect(gain('Billy', 1, target, { dmg_: 0.6 })).toBeCloseTo(2.3 / 1.6, 6)
  }
)

it('leaves her other attacks without the DMG Bonus', () => {
  for (const target of [
    'BasicAttackKittySlash_0:standardDmg',
    'DashAttackOverHere_0:standardDmg',
    'SpecialAttackSurpriseAttack_0:standardDmg',
    'UltimateClawSmash_0:standardDmg',
  ] as const)
    expect(gain('Billy', 6, target), target).toBeCloseTo(1, 6)
})
