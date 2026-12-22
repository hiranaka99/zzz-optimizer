import { expect, it } from 'vitest'
import { conditionalEntries, enemy, own } from '../util'
import { type SquadMember, squad, squadCalculator } from './testSquad'

const key = 'Hugo'
const exSpecial = 'EXSpecialAttackSoulHunterPunishment_0:standardDmg'
const ultimate = 'UltimateBlaspheme_0:standardDmg'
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
  expect(relativeDmg(m6, exSpecial, false)).toBeCloseTo(18.492 * 1.6, 6)
  expect(relativeDmg(m6, exSpecial, true)).toBeCloseTo(42.492 * 1.6, 6)
  expect(relativeDmg(m6, ultimate, false)).toBeCloseTo(34.717, 6)
  expect(relativeDmg(m6, ultimate, true)).toBeCloseTo(68.717 * 1.6, 6)
})

it('needs a Stunned enemy for Totalize at Mindscape 0', () => {
  const m0 = { conds: { stun_left: 15 } }
  expect(relativeDmg(m0, exSpecial, false)).toBeCloseTo(7.132, 6)
  expect(relativeDmg(m0, ultimate, false)).toBeCloseTo(29.161, 6)
})

/** The bonuses a Totalize hit gets over Hugo's regular Special Attack */
function totalizeBonuses(
  damageType1: 'exSpecial' | 'ult',
  {
    mindscape,
    isStunned = false,
    reverb = true,
    ability = true,
  }: {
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
      calc.compute(own.final[stat].withTag({ damageType1: type })).val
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
