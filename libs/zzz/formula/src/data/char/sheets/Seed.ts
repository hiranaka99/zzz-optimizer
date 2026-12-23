import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpEq,
  cmpGE,
  prod,
  subscript,
  tag,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Seed'
import {
  allBoolConditionals,
  allNumConditionals,
  customDmg,
  notOwnBuff,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  team,
} from '../../util'
import { forVanguard } from '../seedVanguard'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  listHitBonus,
  mindscapeGate,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Seed'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { directStrike, onslaught } = allBoolConditionals(key)
const { energy_consumed } = allNumConditionals(
  key,
  true,
  0,
  dm.m2.max_energy_consumed
)

// Seed's EX Special Attack gives the Vanguard Direct Strike, and the Vanguard's
// gives Seed Onslaught. While both last, both Agents have Besiege. The settings
// are Seed's, whoever gets the buff.
const seed = { src: key, dst: key } as const
const directStrikeActive = tag(directStrike.ifOn(1), seed)
const besiegeActive = prod(directStrikeActive, tag(onslaught.ifOn(1), seed))
const besiege = (node: NumNode | number) => cmpEq(besiegeActive, 1, node)
const vanguardDirectStrike = (node: NumNode | number) =>
  forVanguard(cmpEq(directStrikeActive, 1, node))
const besiege_dmg_ = besiege(percent(subscript(char.core, dm.core.dmg_)))
const m2_defIgn_ = cmpGE(
  char.mindscape,
  2,
  besiege(percent(dm.m2.besiege_defIgn_))
)
const abilityCheck = (node: NumNode | number) =>
  cmpGE(team.common.count.withSpecialty('attack'), 2, node)

const ability_basic_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'basic',
  abilityCheck(percent(dm.ability.basic_ult_dmg_))
)
const ability_basic_electric_resIgn_ =
  ownBuff.combat.resIgn_.electric.addWithDmgType(
    'basic',
    abilityCheck(percent(dm.ability.electric_resIgn_))
  )
const m1_basic_crit_dmg_ = ownBuff.combat.crit_dmg_.addWithDmgType(
  'basic',
  cmpGE(char.mindscape, 1, percent(dm.m1.basic_crit_dmg_))
)

// 5% for every 5 Energy consumed, up to 120:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1461.json#L1652
// The game counts from the start of the EX Special Attack (10, then 5 per
// barrage tick), and raises only Slaughter's hits:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Seed_Talent_02.json#L98-L117
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Seed_Talent_02.json#L140-L176
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Seed_Talent_02.json#L215-L238
const m2_slaughter_dmg_ = ownBuff.combat.common_dmg_.add(
  cmpGE(
    char.mindscape,
    2,
    prod(
      energy_consumed,
      percent(dm.m2.basic_dmg_ / dm.m2.energy_consumed_step)
    )
  )
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic Attack Chrysanthemum 1-2 hits are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackChrysanthemumWheelDance',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackChrysanthemumWheelDance',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash Attack is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackMagneticWheelDance',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFallingPetalsSlaughter',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...ability_basic_dmg_,
      ...ability_basic_electric_resIgn_,
      m2_slaughter_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFallingPetalsDownfallFirstForm',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...ability_basic_dmg_,
      ...ability_basic_electric_resIgn_,
      ...m1_basic_crit_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackFallingPetalsDownfallSecondForm',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      ...ability_basic_dmg_,
      ...ability_basic_electric_resIgn_,
      ...m1_basic_crit_dmg_
    )
  ),

  // Slaughter fires 3 laser beams of 165% ATK each, at most once every 3s. This
  // is the DMG of all 3, which matches the 495% of skill row 1461021.
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1461.json#L1676
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Seed_Talent_04.json#L68-L100
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AvatarSkillTemplateTb.json#L33923-L33927
  // Unconfirmed (#466): the beams' attribute and whether the Additional Ability
  // covers them, so they have neither.
  ...customDmg(
    'm6_dmg',
    { damageType1: 'elemental' },
    ...mindscapeGate(
      6,
      statScaledBaseDmg(own.final.atk, dm.m6.laser_beams * dm.m6.dmg)
    )
  ),

  // Buffs
  registerBuff(
    'core_atk',
    ownBuff.combat.atk.add(
      onslaught.ifOn(subscript(char.core, dm.core.onslaught_atk))
    )
  ),
  registerBuff(
    'core_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      onslaught.ifOn(percent(subscript(char.core, dm.core.onslaught_crit_dmg_)))
    )
  ),
  registerBuff(
    'core_vanguard_atk',
    notOwnBuff.combat.atk.add(
      vanguardDirectStrike(subscript(char.core, dm.core.direct_strike_atk))
    )
  ),
  registerBuff(
    'core_vanguard_crit_dmg_',
    notOwnBuff.combat.crit_dmg_.add(
      vanguardDirectStrike(
        percent(subscript(char.core, dm.core.direct_strike_crit_dmg_))
      )
    )
  ),
  registerBuff('core_dmg_', ownBuff.combat.common_dmg_.add(besiege_dmg_)),
  registerBuff(
    'core_vanguard_dmg_',
    notOwnBuff.combat.common_dmg_.add(forVanguard(besiege_dmg_))
  ),
  registerBuff(
    'ability_basic_dmg_',
    ability_basic_dmg_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'ability_basic_electric_resIgn_',
    ability_basic_electric_resIgn_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'ability_ult_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'ult',
      abilityCheck(percent(dm.ability.basic_ult_dmg_))
    )
  ),
  registerBuff(
    'ability_ult_electric_resIgn_',
    ownBuff.combat.resIgn_.electric.addWithDmgType(
      'ult',
      abilityCheck(percent(dm.ability.electric_resIgn_))
    )
  ),
  registerBuff(
    'm1_basic_crit_dmg_',
    m1_basic_crit_dmg_,
    undefined,
    undefined,
    false
  ),
  // `TeamModifier` ignores DEF in `OnHitOther`, which only covers direct hits
  // (#378), for Seed and the Vanguard alike:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Seed_Talent_02.json#L194-L213
  registerBuff('m2_defIgn_', ownBuff.combat.direct_defIgn_.add(m2_defIgn_)),
  registerBuff(
    'm2_vanguard_defIgn_',
    notOwnBuff.combat.direct_defIgn_.add(forVanguard(m2_defIgn_))
  ),
  listHitBonus('m2_slaughter_dmg_', m2_slaughter_dmg_, 2),
  registerBuff(
    'm4_ult_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'ult',
      cmpGE(char.mindscape, 4, besiege(percent(dm.m4.ult_dmg_)))
    )
  ),
  registerBuff(
    'm6_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 6, percent(dm.m6.crit_dmg_))
    )
  )
)
export default sheet
