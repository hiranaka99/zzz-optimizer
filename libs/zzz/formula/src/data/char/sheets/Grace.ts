import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Grace'
import {
  allBoolConditionals,
  allNumConditionals,
  enemyDebuff,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import { abloomSource, listAbloomShares } from '../abloomSource'
import {
  dmgDazeAndAnomOverride,
  enhancedAttackGate,
  entriesForChar,
  listHitBonus,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Grace'

const { char } = own

const { fullZap, grenadeHit, chargeConsumed, zapConsumed, abloom } =
  allBoolConditionals(key)
const { exSpecialHit } = allNumConditionals(key, true, 0, dm.ability.stacks)

// The extra Pulse Grenade (3.4 char_Grace_gen.json, special.Pulse).
// Wind: https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1181.json#L729
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Lisa_Upgrade_01.json#L474-L502
// Unconfirmed: the game table's `AS_AbloomDamageRatio`, 357% ATK for every
// attribute, is 2% above these shares of the text (28.56% for Wind).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/FileCfg/AbilityConfigTemplateTb.json#L6824-L6842
const abloomShares = {
  ether: percent(5.6),
  electric: percent(2.8),
  fire: percent(7),
  physical: percent(0.5),
  ice: percent(0.7),
  wind: percent(0.28),
}

/**
 * 1 from Potential Lv. 1, which adds Pulse (3.4 HakushinData c89ce79,
 * character/1181.json:727–731)
 */
const enhancedKit = cmpGE(char.potential, 1, 1)

// Grenades thrown per use, in the hit rows (1181005 and 1181006 * 2) and with
// M6. With full Zap stacks, M6 throws "an extra grenade" and increases "each
// grenade's DMG to 200%" (3.4 HakushinData c89ce79, character/1181.json:1615).
const grenades = {
  special: { base: 1, m6: 2 },
  exSpecial: { base: 2, m6: 3 },
}
/**
 * M6's DMG relative to the whole hit row. The game has M6 versions of these
 * throws, two for the Special and three for the EX Special:
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LisaAbility/Lisa_SpBulletEvent.json#L1272-L1321
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LisaAbility/Lisa_SpBulletEvent.json#L1667-L1746
 * Vortex Cluster Grenade and Pulse Grenade have none: among the enhanced kit's
 * `Lisa_Upgrade_*` throws, only Cycle's (Branch03) has one. That one is only
 * for the throw at 8 Zap stacks, so M6 leaves its average throw alone:
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lisa_Upgrade_Branch03_Bullet_Launcher.json#L210-L251
 */
const m6GrenadeMult = ({ base, m6 }: { base: number; m6: number }) =>
  ownBuff.dmg.mv_mult_.add(
    cmpGE(
      char.mindscape,
      6,
      fullZap.ifOn(percent((m6 / base) * dm.m6.mv_mult_))
    )
  )
const m6_special_mv_mult_ = m6GrenadeMult(grenades.special)
const m6_exSpecial_mv_mult_ = m6GrenadeMult(grenades.exSpecial)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic hits 1, 2 and 4 are physical, and so is Moving Shot (1181015):
    // 3.4 char_Grace_gen.json, BasicAttackHighPressureSpike, and logs in #481
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackHighPressureSpike',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackHighPressureSpike',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackHighPressureSpike',
      3,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackHighPressureSpike',
      4,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackQuickInspection',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackObstructionRemoval',
      0,
      { attribute: 'electric', damageType1: 'special' },
      'atk',
      {},
      m6_special_mv_mult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackSuperchargedObstructionRemoval',
      0,
      { attribute: 'electric', damageType1: 'exSpecial' },
      'atk',
      {},
      m6_exSpecial_mv_mult_
    ),
    // 3.4 HakushinData c89ce79, character/1181.json:732–736 and 886–943 have
    // Cycle at Potential Lv. 1+ only.
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackObstructionRemovalCycle',
      0,
      { attribute: 'electric', damageType1: 'special' },
      'atk',
      ...enhancedAttackGate()
    ),
    // 3.4 HakushinData c89ce79, character/1181.json:722–726, 855–884.
    // Logs A, B and D in #78: 1181020 splits one EX multiplier across
    // the opening hit, six field ticks and the final hit.
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'VortexClusterGrenadeBaseMultiplier',
      0,
      { attribute: 'electric', damageType1: 'exSpecial' },
      'atk',
      ...enhancedAttackGate(fullZap)
    ),
    // 1181019 is the extra Pulse throw's direct hit (NormalSp in #78).
    // Abloom triggers separately on hit. See 1181.json:728–731, 945–974
    // and ZenlessData e394577, Data/_unsorted/Lisa_Upgrade_01.json:318–351.
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'PulseGrenadeMultiplier',
      0,
      { attribute: 'electric', damageType1: 'special' },
      'atk',
      ...enhancedAttackGate()
    )
  ),

  // Buffs
  abloomSource({
    name: 'grenadeAbloomDmg',
    owner: key,
    active: abloom.ifOn(enhancedKit),
    shares: abloomShares,
  }),
  listAbloomShares(
    'special',
    abloomShares,
    (share) => abloom.ifOn(share),
    cmpGE(enhancedKit, 1, 'infer', '')
  ),
  registerBuff(
    'core_special_electric_anomBuildup_',
    ownBuff.combat.anomBuildup_.electric.addWithDmgType(
      'special',
      fullZap.ifOn(percent(subscript(char.core, dm.core.electric_anomBuildup_)))
    )
  ),
  registerBuff(
    'core_exSpecial_electric_anomBuildup_',
    ownBuff.combat.anomBuildup_.electric.addWithDmgType(
      'exSpecial',
      fullZap.ifOn(percent(subscript(char.core, dm.core.electric_anomBuildup_)))
    )
  ),
  // A debuff on the enemy that raises the next Shock, whoever triggers it. Like
  // Vivian's Corruption bonus, it is part of `Actor_BuffDamageRatio`:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LisaAbility/Lisa_Elec_MathSkill.json#L186-L214
  // Vortex has the bonus too, through a debuff left when the Shock ends. The
  // `anomaly` type covers it, but not Disorder. Two stacks reaching Vortex is
  // inferred, not measured: each stack that ends adds one to a debuff that
  // holds two. The Shock hook above adds a single stack's 18%, yet the logs in
  // #481 show 36% at two stacks, so each stack runs its own hooks.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LisaAbility/Lisa_Elec_MathSkill.json#L138-L162
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LisaAbility/Lisa_Elec_MathSkill.json#L245-L252
  registerBuff(
    'ability_shock_dmg_',
    teamBuff.combat.buff_.electric.addWithDmgType(
      'anomaly',
      cmpGE(
        sum(
          team.common.count.electric,
          team.common.count.withFaction('BelebogHeavyIndustries'),
          // Below Potential Lv. 1 an Anomaly Agent doesn't activate it, so
          // Grace counts alone. 3.4 HakushinData c89ce79,
          // character/1181.json:1384 (Lv. 0) and 1482 (Lv. 1+)
          cmpGE(
            char.potential,
            1,
            team.common.count.withSpecialty('anomaly'),
            1
          )
        ),
        4,
        prod(exSpecialHit, percent(dm.ability.shock_dmg_))
      )
    )
  ),
  registerBuff(
    'potential_electric_dmg_',
    ownBuff.combat.dmg_.electric.add(
      zapConsumed.ifOn(
        percent(subscript(char.potential, dm.potential.electric_dmg_))
      )
    )
  ),
  registerBuff(
    'm2_electric_resRed_',
    enemyDebuff.common.resRed_.electric.add(
      cmpGE(char.mindscape, 2, grenadeHit.ifOn(percent(dm.m2.electric_resRed_)))
    )
  ),
  registerBuff(
    'm2_electric_anomBuildupResRed_',
    enemyDebuff.common.anomBuildupRes_.electric.add(
      cmpGE(
        char.mindscape,
        2,
        grenadeHit.ifOn(percent(-dm.m2.electric_anomBuildupResRed_))
      )
    )
  ),
  // Energy Generation Rate, not Energy Regen. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1181.json#L1603
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/LisaAbility/Lisa_Talent_03.json#L300
  registerBuff(
    'm4_enerGenRate_',
    ownBuff.combat.enerGenRate_.add(
      cmpGE(char.mindscape, 4, chargeConsumed.ifOn(percent(dm.m4.enerGenRate_)))
    )
  ),
  listHitBonus('m6_special_mv_mult_', m6_special_mv_mult_, 6),
  listHitBonus('m6_exSpecial_mv_mult_', m6_exSpecial_mv_mult_, 6)
)
export default sheet
