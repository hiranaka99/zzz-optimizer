import { conditionalEntries, enemy, ownBuff } from '../util'
import { type SquadMember, squad } from './testSquad'

const key = 'Anby'
const thunderbolt = 'BasicAttackThunderbolt_0'
const special = 'SpecialAttackForkLightning_0'
const exSpecial = 'EXSpecialAttackLightningBolt_0'
const dash = 'DashAttackTaserBlast_0'

type Build = Omit<SquadMember, 'key'>

const anby = (member: Build = {}, stunned = 0) =>
  squad(
    [{ key, ...member }],
    [conditionalEntries('enemy', key, null)('isStunned', stunned)]
  )

// "Launch a Basic Attack: Thunderbolt, Special Attack, or EX Special Attack
// after the 3rd hit of Anby's Basic Attack for an extra 32% / 64% Daze.", at
// Core Skill Lv. 1 and 7:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L1341
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L1425
it.each([
  { core: 0, multiplier: 1.32 },
  { core: 6, multiplier: 1.64 },
])(
  'inflicts $multiplier times the Daze after the 3rd Basic Attack hit at Core $core',
  ({ core, multiplier }) => {
    const gain = (
      hit: typeof thunderbolt | typeof special | typeof exSpecial
    ) =>
      anby({ core, conds: { core_after3rdBasic: 1 } }).formula(
        key,
        `${hit}:dazeBuildup`
      ) / anby({ core }).formula(key, `${hit}:dazeBuildup`)

    for (const hit of [thunderbolt, special, exSpecial] as const)
      expect(gain(hit), hit).toBeCloseTo(multiplier, 6)
  }
)

it('leaves the Daze of her other attacks alone', () => {
  const buffed = anby({ mindscape: 2, conds: { core_after3rdBasic: 1 } })
  for (const hit of [
    'BasicAttackTurboVolt_3',
    dash,
    'DodgeCounterThunderclap_0',
    'ChainAttackElectroEngine_0',
    'UltimateOverdriveEngine_0',
    'AssistFollowUpLightningWhirl_0',
  ] as const) {
    const daze = anby().formula(key, `${hit}:dazeBuildup`)
    expect(daze, hit).toBeGreaterThan(0)
    expect(buffed.formula(key, `${hit}:dazeBuildup`) / daze, hit).toBeCloseTo(
      1,
      6
    )
  }
})

// "When Anby's EX Special Attack hits an enemy that is not Stunned, the Daze
// inflicted is increased by 10%.":
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L1451
// It adds to the same property as the Core Passive, so the two are summed:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/AnbiAbility/Anbi_UniqueSkill.json#L19
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/AnbiAbility/Anbi_Talent_02.json#L55
it.each([
  { mindscape: 1, stunned: 0, after3rd: 0, multiplier: 1 },
  { mindscape: 2, stunned: 0, after3rd: 0, multiplier: 1.1 },
  { mindscape: 2, stunned: 1, after3rd: 0, multiplier: 1 },
  { mindscape: 2, stunned: 0, after3rd: 1, multiplier: 1.74 },
  { mindscape: 2, stunned: 1, after3rd: 1, multiplier: 1.64 },
])(
  'inflicts $multiplier times the EX Special Daze at M$mindscape with Stunned $stunned and the Core Passive $after3rd',
  ({ mindscape, stunned, after3rd, multiplier }) => {
    const daze = (member: Build) =>
      anby(member, stunned).formula(key, `${exSpecial}:dazeBuildup`)
    expect(
      daze({ mindscape, conds: { core_after3rdBasic: after3rd } }) / daze({})
    ).toBeCloseTo(multiplier, 6)
  }
)

// "When she hits an enemy with her Basic Attack or Dash Attack, 1 stack of
// Charge is consumed, increasing that attack's DMG by 45%.":
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L1475
it.each([
  { hit: 'BasicAttackTurboVolt_0', mindscape: 6, dmg_: 0.45 },
  { hit: 'BasicAttackTurboVolt_3', mindscape: 6, dmg_: 0.45 },
  { hit: thunderbolt, mindscape: 6, dmg_: 0.45 },
  { hit: dash, mindscape: 6, dmg_: 0.45 },
  { hit: dash, mindscape: 5, dmg_: 0 },
  { hit: special, mindscape: 6, dmg_: 0 },
  { hit: exSpecial, mindscape: 6, dmg_: 0 },
  { hit: 'DodgeCounterThunderclap_0', mindscape: 6, dmg_: 0 },
] as const)(
  'adds $dmg_ DMG Bonus to $hit when it consumes Charge at M$mindscape',
  ({ hit, mindscape, dmg_ }) => {
    const damage = (m6ChargeConsumed: number, otherDmg_: number) =>
      anby({
        mindscape,
        stats: [ownBuff.combat.common_dmg_.add(otherDmg_)],
        conds: { m6ChargeConsumed },
      }).formula(key, `${hit}:standardDmg`)
    expect(damage(0, 0)).toBeGreaterThan(0)
    // It adds to other DMG Bonus instead of multiplying it
    for (const other of [0, 0.6])
      expect(damage(1, other) / damage(0, other)).toBeCloseTo(
        (1 + other + dmg_) / (1 + other),
        6
      )
  }
)

// "Slashes all nearby enemies, dealing Physical DMG.":
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1011.json#L565
it.each([
  { attribute: 'physical', dmg: 1.5, res: 0.8 },
  { attribute: 'electric', dmg: 1, res: 1 },
] as const)(
  'multiplies Taser Blast by $dmg with +50% $attribute DMG Bonus and by $res with 20% enemy RES',
  ({ attribute, dmg, res }) => {
    const damage = (...args: Parameters<typeof squad>) =>
      squad(...args).formula(key, `${dash}:standardDmg`)
    const base = damage([{ key }])
    expect(base).toBeGreaterThan(0)
    expect(
      damage([{ key, stats: [ownBuff.combat.dmg_[attribute].add(0.5)] }]) / base
    ).toBeCloseTo(dmg, 6)
    expect(
      damage([{ key }], [enemy.common.res_[attribute].add(0.2)]) / base
    ).toBeCloseTo(res, 6)
  }
)
