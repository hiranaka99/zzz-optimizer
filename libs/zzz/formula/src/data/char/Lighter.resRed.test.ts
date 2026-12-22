import { enemy } from '../util'
import { squad } from './testSquad'

const key = 'Lighter'

/** Lighter's enemy debuffs, and the DMG they add to a hit of each teammate */
function debuffs(mindscape: number, conds: Record<string, number>) {
  const build = (conds: Record<string, number>) =>
    squad(
      [
        { key, mindscape, conds },
        { key: 'Ellen' }, // Ice
        { key: 'Soldier11' }, // Fire
      ],
      [enemy.common.res_.ice.add(0.2)],
      'nonCrit'
    )
  const on = build(conds)
  const off = build({})
  const gain = (member: 'Ellen' | 'Soldier11') =>
    on.formula(member, 'standardDmgInst') /
    off.formula(member, 'standardDmgInst')
  return {
    ice: on.calc.compute(enemy.common.resRed_.ice).val,
    fire: on.calc.compute(enemy.common.resRed_.fire).val,
    stun: on.calc.compute(enemy.common.stun_).val,
    iceGain: gain('Ellen'),
    fireGain: gain('Soldier11'),
  }
}

// Core Passive: 15% Ice and Fire RES reduction (HakushinData c89ce79,
// character/1161.json:2040). Mindscape 1: a further 10%, and Mindscape 2: 25%
// Stun DMG Multiplier with Collapse (same file, :2060 and :2066).
//
// The Mindscape 1 text reads as if its RES reduction came with Collapse, but the
// game adds it to the Core Passive debuff that Morale Burst hits apply:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LighterAbility/Lighter_Talent_01.json#L7-L37
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LighterAbility/Lighter_UniqueSkill.json#L285-L296
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LighterAbility/Lighter_UniqueSkill.json#L483-L498
describe('Lighter — Ice and Fire RES reduction', () => {
  it.each([
    { mindscape: 0, morale_burst_hit: 0, collapse: 0, resRed: 0 },
    { mindscape: 0, morale_burst_hit: 1, collapse: 0, resRed: 0.15 },
    { mindscape: 0, morale_burst_hit: 0, collapse: 1, resRed: 0 },
    { mindscape: 0, morale_burst_hit: 1, collapse: 1, resRed: 0.15 },
    { mindscape: 1, morale_burst_hit: 0, collapse: 0, resRed: 0 },
    { mindscape: 1, morale_burst_hit: 1, collapse: 0, resRed: 0.25 },
    { mindscape: 1, morale_burst_hit: 0, collapse: 1, resRed: 0 },
    { mindscape: 1, morale_burst_hit: 1, collapse: 1, resRed: 0.25 },
  ])(
    'is $resRed at M$mindscape with Morale Burst hit $morale_burst_hit and Collapse $collapse',
    ({ mindscape, morale_burst_hit, collapse, resRed }) => {
      const actual = debuffs(mindscape, { morale_burst_hit, collapse })
      expect(actual.ice).toBeCloseTo(resRed, 8)
      expect(actual.fire).toBeCloseTo(resRed, 8)
      // The enemy has 20% Ice RES and 10% Fire RES
      expect(actual.iceGain).toBeCloseTo((0.8 + resRed) / 0.8, 6)
      expect(actual.fireGain).toBeCloseTo((0.9 + resRed) / 0.9, 6)
    }
  )

  it.each([
    { mindscape: 1, collapse: 1, stun: 1.5 },
    { mindscape: 2, collapse: 0, stun: 1.5 },
    { mindscape: 2, collapse: 1, stun: 1.75 },
  ])(
    'is 0 without a Morale Burst hit at M$mindscape, with a $stun Stun DMG Multiplier at Collapse $collapse',
    ({ mindscape, collapse, stun }) => {
      const actual = debuffs(mindscape, { collapse })
      expect(actual.stun).toBeCloseTo(stun, 8)
      expect(actual.ice).toBe(0)
      expect(actual.fire).toBe(0)
    }
  )
})
