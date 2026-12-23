import { expect, it } from 'vitest'
import { conditionalEntries, enemy, own, ownBuff } from '../util'
import { hitPartName } from './partDmg'
import { type SquadMember, squad, squadCalculator } from './testSquad'

const key = 'Hugo'
const exSpecial = 'EXSpecialAttackSoulHunterPunishment_0:standardDmg'
const ultimate = 'UltimateBlaspheme_0:standardDmg'
const exSpecialParts = [0, 1].map((part) =>
  hitPartName('EXSpecialAttackSoulHunterPunishment_0', part)
)
const special = 'SpecialAttackSoulHunterJudgment_0:standardDmg'
const stunned = conditionalEntries('enemy', key, null)('isStunned', 1)
// Leaves the DMG Multiplier and DMG Bonus as the only differences between hits
const noDef = enemy.common.def.add(-953)

/** A hit's DMG relative to a hit with a 100% DMG Multiplier and no bonuses */
function relativeDmg(
  member: Omit<SquadMember, 'key'>,
  hit: typeof exSpecial | typeof ultimate,
  isStunned: boolean
) {
  const hugo = squad(
    [{ key, ...member }],
    [noDef, ...(isStunned ? [stunned] : [])],
    'nonCrit'
  )
  // Totalize never touches the regular Special Attack: 85.3% + 7.8% per level.
  // Mindscapes 3 and 5 each raise skill Lv. 11 by 2. The same data gives the
  // EX Special 373.2% + 34% per level, and the Ultimate 1527.1% + 138.9%
  // (HakushinData c89ce79, character/1291.json:1031, 1089 and 1272).
  const specialMult = 0.853 + 0.078 * (member.mindscape === 6 ? 14 : 10)
  return (hugo.formula(key, hit) / hugo.formula(key, special)) * specialMult
}

// "When the Finishing Move of EX Special Attack: Soul Hunter - Punishment or
// Ultimate: Blaspheme hits an enemy while they are Stunned, it triggers the
// Totalize effect, increasing the DMG Multiplier of the skill's Finishing Move
// by 1,000%", plus 280% per second of Stun left up to 5s and 100% per second
// from 5s to 15s (HakushinData c89ce79,
// character/1291.json:1887, Core F). The game adds
// in-combat ATK × ratio to the Finishing Move:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_UniqueSkill.json#L307-L392
it.each([
  { hit: exSpecial, stun_left: 0, mult: 17.132 },
  { hit: exSpecial, stun_left: 5, mult: 31.132 },
  { hit: exSpecial, stun_left: 15, mult: 41.132 },
  { hit: ultimate, stun_left: 0, mult: 39.161 },
  { hit: ultimate, stun_left: 5, mult: 53.161 },
  { hit: ultimate, stun_left: 15, mult: 63.161 },
] as const)(
  'Totalize raises $hit to $mult × ATK with $stun_left s of Stun left',
  ({ hit, stun_left, mult }) => {
    expect(relativeDmg({ conds: { stun_left } }, hit, true)).toBeCloseTo(
      mult,
      6
    )
  }
)

// "The Finishing Move of EX Special Attack: Soul Hunter - Punishment also
// triggers the Totalize effect when hitting an enemy that isn't Stunned,
// boosting the DMG multiplier of the Finishing Move by a fixed 1,000%"
// (HakushinData c89ce79, character/1291.json:1937). The +60% DMG covers both
// cases, and the Ultimate only has the Stunned one:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_Talent_04.json#L16-L92
it('Mindscape 6 triggers Totalize with the EX Special on an unstunned enemy', () => {
  // The Stun left only counts against a Stunned enemy.
  const m6 = { mindscape: 6, conds: { stun_left: 15 } }
  // At Lv. 15 the first hit has 18.7% + 14 × 1.7% = 42.5% and the Finishing Move
  // 354.5% + 14 × 32.3% = 806.7% (HakushinData c89ce79,
  // character/1291.json:1089-1129). Only the Finishing Move gets the +60% DMG.
  expect(relativeDmg(m6, exSpecial, false)).toBeCloseTo(
    0.425 + (8.067 + 10) * 1.6,
    6
  )
  expect(relativeDmg(m6, exSpecial, true)).toBeCloseTo(
    0.425 + (8.067 + 34) * 1.6,
    6
  )
  expect(relativeDmg(m6, ultimate, false)).toBeCloseTo(34.717, 6)
  expect(relativeDmg(m6, ultimate, true)).toBeCloseTo(68.717 * 1.6, 6)
})

it('needs a Stunned enemy for Totalize at Mindscape 0', () => {
  const m0 = { conds: { stun_left: 15 } }
  expect(relativeDmg(m0, exSpecial, false)).toBeCloseTo(7.132, 6)
  expect(relativeDmg(m0, ultimate, false)).toBeCloseTo(29.161, 6)
})

/**
 * The bonuses a Totalize hit gets over Hugo's regular Special Attack
 * @param part Which part of the EX Special to read, the Finishing Move if unset
 */
function totalizeBonuses(
  damageType1: 'exSpecial' | 'ult',
  {
    part = 1,
    mindscape,
    isStunned = false,
    reverb = true,
    ability = true,
  }: {
    part?: number
    mindscape: number
    isStunned?: boolean
    reverb?: boolean
    ability?: boolean
  }
) {
  const calc = squadCalculator(
    [
      { key, mindscape, conds: { dark_abyss_reverb: Number(reverb) } },
      // Ellen shares Hugo's attribute; Anton shares neither condition.
      { key: ability ? 'Ellen' : 'Anton' },
    ],
    isStunned ? [stunned] : []
  ).withTag({ src: key, dst: key })
  const bonus = (
    stat: 'addlMult_' | 'dmg_' | 'crit_' | 'crit_dmg_' | 'defIgn_'
  ) => {
    const read = (type: 'exSpecial' | 'ult' | 'special') =>
      calc.compute(
        own.final[stat].withTag({
          damageType1: type,
          ...(type === 'exSpecial' && { name: exSpecialParts[part] }),
        })
      ).val
    return Number((read(damageType1) - read('special')).toFixed(8))
  }
  return {
    addlMult_: bonus('addlMult_'),
    dmg_: bonus('dmg_'),
    crit_: bonus('crit_'),
    crit_dmg_: bonus('crit_dmg_'),
    defIgn_: bonus('defIgn_'),
  }
}

const none = { addlMult_: 0, dmg_: 0, crit_: 0, crit_dmg_: 0, defIgn_: 0 }
// Additional Ability 40% + Mindscape 6 60% DMG, Mindscape 1 CRIT and
// Mindscape 2 DEF ignore (HakushinData c89ce79, character/1291.json:1888,
// 1907, 1913 and 1937). At Core F with no Stun left, Totalize adds 1,000%.
const all = {
  addlMult_: 10,
  dmg_: 1,
  crit_: 0.12,
  crit_dmg_: 0.3,
  defIgn_: 0.15,
}

// The Additional Ability, Mindscape 1 and Mindscape 2 each have a Mindscape 6
// branch for the EX Special on an unstunned enemy, and none for the Ultimate:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_MathSkill.json#L97-L124
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_UniqueSkill.json#L803-L885
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/HugoVladAbility/HugoVlad_Talent_02.json#L32-L56
it('Mindscape 6 gives an unstunned EX Special every Totalize bonus', () => {
  const mindscape = 6
  expect(totalizeBonuses('exSpecial', { mindscape })).toEqual(all)
  expect(totalizeBonuses('exSpecial', { mindscape, reverb: false })).toEqual({
    ...all,
    crit_: 0,
    crit_dmg_: 0,
  })
  expect(totalizeBonuses('exSpecial', { mindscape, ability: false })).toEqual({
    ...all,
    dmg_: 0.6,
  })
  expect(totalizeBonuses('ult', { mindscape })).toEqual(none)
})

it.each([0, 1, 2, 3, 4, 5])(
  'gives no Totalize bonus on an unstunned enemy at Mindscape %i',
  (mindscape) => {
    expect(totalizeBonuses('exSpecial', { mindscape })).toEqual(none)
    expect(totalizeBonuses('ult', { mindscape })).toEqual(none)
  }
)

it.each(['exSpecial', 'ult'] as const)(
  'gives %s the Totalize bonuses unlocked so far on a Stunned enemy',
  (type) => {
    const bonuses = (mindscape: number) =>
      totalizeBonuses(type, { mindscape, isStunned: true })
    expect(bonuses(0)).toEqual({ ...none, addlMult_: 10, dmg_: 0.4 })
    expect(bonuses(1)).toEqual({ ...all, dmg_: 0.4, defIgn_: 0 })
    expect(bonuses(2)).toEqual({ ...all, dmg_: 0.4 })
    expect(bonuses(6)).toEqual(all)
  }
)

// The game gives these buffs to the hit `ExSpecial_Enhance_01_AttackProperty_02_03`
// only, and not to `_01`, `_02_01` or `_02_02`.
// See the sheet for the sources.
it.each([false, true])(
  "gives the EX Special's first hit no Totalize buff (Stunned: %s)",
  (isStunned) => {
    const bonuses = totalizeBonuses('exSpecial', {
      part: 0,
      mindscape: 6,
      isStunned,
    })
    expect(bonuses).toMatchObject({
      dmg_: 0,
      crit_: 0,
      crit_dmg_: 0,
      defIgn_: 0,
    })
  }
)

describe("the EX Special's two parts", () => {
  type Extra = Pick<SquadMember, 'mindscape' | 'stats' | 'skills'>
  const hugoWith = (extra: Extra, isStunned: boolean) =>
    squad(
      [
        { key, conds: { dark_abyss_reverb: 1, stun_left: 15 }, ...extra },
        { key: 'Ellen' },
      ],
      isStunned ? [stunned] : []
    )

  // DMG, CRIT Rate, CRIT DMG and DEF ignore multiply each other, so this fails
  // if each is scaled to the Finishing Move's share on its own.
  it.each([
    { mindscape: 0, isStunned: true, dmg_: 0.4, m1: 0, defIgn_: 0 },
    { mindscape: 2, isStunned: true, dmg_: 0.4, m1: 1, defIgn_: 0.15 },
    { mindscape: 6, isStunned: true, dmg_: 1, m1: 1, defIgn_: 0.15 },
    { mindscape: 6, isStunned: false, dmg_: 1, m1: 1, defIgn_: 0.15 },
  ])(
    'add up, only the second with Totalize, at Mindscape $mindscape (Stunned: $isStunned)',
    ({ mindscape, isStunned, dmg_, m1, defIgn_ }) => {
      const hugo = hugoWith({ mindscape }, isStunned)
      const growths = mindscape === 6 ? 14 : 10
      const crit_ = hugo.final(key, 'crit_')
      const crit_dmg_ = hugo.final(key, 'crit_dmg_')
      // The regular Special Attack has every other factor of both parts.
      const perMult = hugo.formula(key, special) / (0.853 + 0.078 * growths)
      // Level factor 794 at Lv. 60
      const def = (ignored: number) => 794 / (794 + 953 * (1 - ignored))
      const critMult = (added: number) =>
        1 + (crit_ + 0.12 * added) * (crit_dmg_ + 0.3 * added)
      const totalize =
        (1 + dmg_) * (critMult(m1) / critMult(0)) * (def(defIgn_) / def(0))
      const firstHit = 0.187 + 0.017 * growths
      const finishingMove = 3.545 + 0.323 * growths + (isStunned ? 34 : 10)
      expect(hugo.formula(key, exSpecial) / perMult).toBeCloseTo(
        firstHit + finishingMove * totalize,
        6
      )
    }
  )

  it('are both raised by every other buff', () => {
    const dmg = (...stats: NonNullable<SquadMember['stats']>) =>
      squad([{ key, stats }], [stunned], 'nonCrit').formula(key, exSpecial)
    const base = dmg()
    expect(
      dmg(...ownBuff.combat.dmg_.addWithDmgType('exSpecial', 0.5)) / base
    ).toBeCloseTo(1.5)
    expect(dmg(ownBuff.combat.dmg_.ice.add(0.5)) / base).toBeCloseTo(1.5)
    expect(dmg(ownBuff.combat.common_dmg_.add(0.5)) / base).toBeCloseTo(1.5)
    expect(dmg(ownBuff.dmg.mv_mult_.add(2)) / base).toBeCloseTo(2)
  })

  // As on every hit row. Without DEF, RES or bonuses it is added unchanged, and
  // the +60% DMG only reaches the share of the Finishing Move.
  it('count flat DMG and added multipliers once', () => {
    const gain = (
      mindscape: number,
      ...stats: NonNullable<SquadMember['stats']>
    ) => {
      const dmg = (stats: SquadMember['stats']) =>
        squad([{ key, mindscape, stats }], [noDef], 'nonCrit')
      return (
        dmg(stats).formula(key, exSpecial) - dmg([]).formula(key, exSpecial)
      )
    }
    const flat = ownBuff.combat.flat_dmg.add(1000)
    expect(gain(0, flat)).toBeCloseTo(1000)
    expect(gain(6, flat)).toBeCloseTo((1000 * (0.425 + 18.067 * 1.6)) / 18.492)
    const atk = squad([{ key }]).final(key, 'atk')
    expect(gain(0, ownBuff.combat.addlMult_.add(1))).toBeCloseTo(atk)
  })

  // 455.2% + 20.8% per level Daze and 450.97 Buildup (HakushinData c89ce79,
  // character/1291.json:1132-1180), and 20% more Daze while the enemy isn't
  // Stunned (same file, line 1887).
  it('keep their Daze and Anomaly Buildup together', () => {
    const hugo = squad([{ key, mindscape: 6 }])
    const name = 'EXSpecialAttackSoulHunterPunishment_0'
    expect(
      hugo.formula(key, `${name}:dazeBuildup`) / hugo.formula(key, 'dazeInst')
    ).toBeCloseTo((4.552 + 0.208 * 14) * 1.2)
    expect(
      hugo.formula(key, `${name}:anomBuildup`) /
        hugo.formula(key, 'anomalyBuildupInst')
    ).toBeCloseTo(4.5097)
  })

  it('stay one target for DMG', () => {
    const { calc } = squad([{ key }])
    const listed = calc
      .withTag({ src: key, dst: key })
      .listFormulas(own.listing.formulas)
      .map(({ tag }) => tag)
      .filter(({ name }) => name?.startsWith('EXSpecialAttack'))
    expect(listed.map(({ name, q }) => `${name}:${q}`).sort()).toEqual(
      ['anomBuildup', 'dazeBuildup', 'standardDmg'].map(
        (q) => `EXSpecialAttackSoulHunterPunishment_0:${q}`
      )
    )
  })
})
