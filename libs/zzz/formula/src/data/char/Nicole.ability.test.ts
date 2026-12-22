import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { expect, it } from 'vitest'
import type { formulas } from '../testFormulas'
import { enemy, own, ownBuff } from '../util'
import { listedTargetValue } from './listedTargetValue'
import { squad } from './testSquad'

const key = 'Nicole'
const exSpecial = 'EXSpecialAttackStuffedSugarcoatedBullet_0:standardDmg'
const zhuYuanChain = 'ChainAttackEradicationMode_0:standardDmg'

/**
 * Nicole and `mate` against an enemy without DEF, so DEF Reduction does nothing
 * @param dmg_ Extra DMG Bonus for both of them
 */
const withMate = (mate: CharacterKey, bulletsOrFieldHit: number, dmg_ = 0) => {
  const stats = [ownBuff.combat.common_dmg_.add(dmg_)]
  return squad(
    [
      { key, stats, conds: { bulletsOrFieldHit } },
      { key: mate, stats },
    ],
    [enemy.common.def.add(-953)]
  )
}

/**
 * How much the debuff multiplies the DMG of `target`: a `hit:dimension` name,
 * or a listed Anomaly target such as `anomalyDmgInst`
 */
function gain(
  mate: CharacterKey,
  member: CharacterKey,
  target: string,
  dmg_ = 0
) {
  const damage = (bulletsOrFieldHit: number) => {
    const { calc, formula } = withMate(mate, bulletsOrFieldHit, dmg_)
    return target.includes(':')
      ? formula(member, target as keyof (typeof formulas)[typeof member])
      : listedTargetValue(calc, member, target)
  }
  const off = damage(0)
  expect(off).toBeGreaterThan(0)
  return damage(1) / off
}

// "When another character in your squad shares the same Attribute or Faction:
// When Nicole's Core Passive: Mechanical Case applies a debuff to an enemy, all
// units deal 25% more Ether DMG to the target for 3.5s.":
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1031.json#L2217
// The debuff adds to the DMG Bonus only when the damage element is Ether. That
// Ether Anomalies count is inferred from this check:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/NostradamusAbility/Nostradamus_UniqueSkill.json#L133-L151
it.each([
  { mate: 'ZhuYuan', member: 'ZhuYuan', target: zhuYuanChain },
  { mate: 'ZhuYuan', member: 'ZhuYuan', target: 'anomalyDmgInst' },
  { mate: 'ZhuYuan', member: 'ZhuYuan', target: 'disorderDmgInst_ether' },
  { mate: 'ZhuYuan', member: key, target: exSpecial },
  {
    mate: 'ZhuYuan',
    member: key,
    target: 'ChainAttackEtherShellacking_0:standardDmg',
  },
  {
    mate: 'ZhuYuan',
    member: key,
    target: 'UltimateEtherGrenade_0:standardDmg',
  },
  {
    mate: 'ZhuYuan',
    member: key,
    target: 'DodgeCounterDivertedBombard_0:standardDmg',
  },
  {
    mate: 'ZhuYuan',
    member: key,
    target: 'QuickAssistEmergencyBombard_0:standardDmg',
  },
  { mate: 'ZhuYuan', member: key, target: 'anomalyDmgInst' },
  // Billy qualifies by Faction alone
  { mate: 'Billy', member: key, target: exSpecial },
] as const)(
  "with $mate, adds 25% DMG Bonus to $member's $target",
  ({ mate, member, target }) => {
    expect(gain(mate, member, target)).toBeCloseTo(1.25, 6)
    // It adds to other DMG Bonus instead of multiplying it
    expect(gain(mate, member, target, 0.6)).toBeCloseTo(1.85 / 1.6, 6)
  }
)

it.each([
  {
    mate: 'Nekomata',
    member: 'Nekomata',
    target: 'BasicAttackKittySlash_0:standardDmg',
  },
  { mate: 'Nekomata', member: 'Nekomata', target: 'anomalyDmgInst' },
  {
    mate: 'Billy',
    member: 'Billy',
    target: 'BasicAttackFullFirepower_0:standardDmg',
  },
  { mate: 'Billy', member: 'Billy', target: 'anomalyDmgInst' },
  { mate: 'Billy', member: 'Billy', target: 'disorderDmgInst_physical' },
  {
    mate: 'Anby',
    member: 'Anby',
    target: 'BasicAttackTurboVolt_3:standardDmg',
  },
  { mate: 'Anby', member: 'Anby', target: 'anomalyDmgInst' },
  {
    mate: 'StarlightBilly',
    member: 'StarlightBilly',
    target: 'ChainAttackKnightsSwagger_0:sheerDmg',
  },
  // Zhu Yuan's and Nicole's own Physical hits
  {
    mate: 'ZhuYuan',
    member: 'ZhuYuan',
    target: 'BasicAttackDontMove_0:standardDmg',
  },
  {
    mate: 'ZhuYuan',
    member: key,
    target: 'BasicAttackCunningCombo_0:standardDmg',
  },
  {
    mate: 'ZhuYuan',
    member: key,
    target: 'DashAttackJackInTheBox_0:standardDmg',
  },
  // Ellen is neither Ether nor from the Cunning Hares
  { mate: 'Ellen', member: key, target: exSpecial },
] as const)(
  "with $mate, adds nothing to $member's $target",
  ({ mate, member, target }) => {
    expect(gain(mate, member, target)).toBeCloseTo(1, 6)
  }
)

it.each([
  { mate: 'ZhuYuan', debuff: 1, dmg_: 0.25 },
  { mate: 'Nekomata', debuff: 1, dmg_: 0.25 },
  { mate: 'ZhuYuan', debuff: 0, dmg_: 0 },
  { mate: 'Nekomata', debuff: 0, dmg_: 0 },
  { mate: 'Ellen', debuff: 1, dmg_: 0 },
] as const)(
  'gives $dmg_ Ether DMG Bonus with $mate and the debuff toggle at $debuff',
  ({ mate, debuff, dmg_ }) => {
    const { calc } = withMate(mate, debuff)
    for (const member of [key, mate] as const) {
      const view = calc.withTag({ src: member, dst: member })
      const etherDmg_ = view.compute(own.final.dmg_.ether).val
      expect(etherDmg_, member).toBeCloseTo(dmg_, 8)
    }
  }
)
