import {
  cmpGE,
  prod,
  subscript,
  sum,
  sumfrac,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Corin'
import type { SkillParam } from '@genshin-optimizer/zzz/stats/character'
import { isStunned } from '../../common/enemy'
import {
  allBoolConditionals,
  allNumConditionals,
  enemyDebuff,
  hitDmgMult,
  hitDmgPart,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  listHitBonus,
  partShare,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Corin'

const { char } = own

const { chain_ult_hit } = allBoolConditionals(key)
const { exSpecial_chain_ult_hits } = allNumConditionals(
  key,
  true,
  0,
  dm.m2.stacks
)
const { charge } = allNumConditionals(key, true, 0, dm.m6.stacks)

const extended_slash_dmg_ = percent(
  subscript(char.core, dm.core.extended_slash_dmg_)
)
const core_common_dmg_ = ownBuff.combat.common_dmg_.add(extended_slash_dmg_)

// The game adds this ATK to the Base DMG of the chainsaw detonations
// (`Actor_AddedAttackDelta`), so it takes each hit's attribute, damage type and
// bonuses:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/CorinAbility/Corin_Talent_04.json#L105-L168
// The sixth hit listed there, `Branch_03`, matches none of the skills Mindscape 6
// names. It appears to come from a card, so it is left out:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/CorinAbility/Corin_Card_S_02.json#L272-L286
// The 3% and 40 stacks are from HakushinData:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L1738
const m6_charge_mult = cmpGE(
  char.mindscape,
  6,
  prod(hitDmgMult(dm.m6.dmg), hitDmgPart('chargeCount', charge))
)
const m6_detonation_addlMult_ = ownBuff.combat.addlMult_.add(m6_charge_mult)

/**
 * The Core Passive on a hit row that also has the detonation. In her own skills
 * the game gives it to the slashes only, so none of it may reach the Charge DMG
 * that `m6_detonation_addlMult_` adds to the same row:
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/CorinAbility/Corin_UniqueSkill.json#L24-L80
 * @param slash Index of the slash in `row.parts`. Leave it out to cover the
 * row's whole DMG Multiplier.
 */
const coreWithDetonation = (
  row: SkillParam,
  skill: 'dodge' | 'assist',
  slash?: number
) => {
  const rowMult = sum(
    percent(row.DamagePercentage),
    prod(sum(char[skill], -1), percent(row.DamagePercentageGrowth))
  )
  return ownBuff.combat.common_dmg_.add(
    prod(
      extended_slash_dmg_,
      slash === undefined ? 1 : partShare(row, slash, 'dmg', skill),
      sumfrac(rowMult, m6_charge_mult)
    )
  )
}

// These rows add up two skills. The Core Passive only covers the "continuous
// extended slash". Not confirmed: the game data does not say which skill that
// is. The second one (1061016 and 1061020) is taken for it (#466).
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json
const core_dodgeCounter_common_dmg_ = coreWithDetonation(
  dm.dodge.DodgeCounterNope[0],
  'dodge',
  1
)
const core_quickAssist_common_dmg_ = coreWithDetonation(
  dm.assist.QuickAssistEmergencyMeasures[0],
  'assist',
  1
)
// HakushinData has a single skill for the slashes and the detonation here, so
// the detonation's share is unknown. The Core Passive is applied to the whole
// DMG Multiplier, which overstates it by that share.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1061.json#L1441-L1463
const core_assistFollowUp_common_dmg_ = coreWithDetonation(
  dm.assist.AssistFollowUpQuickSweep[0],
  'assist'
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Per-hit buffs
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackWipeout',
      2,
      { damageType1: 'basic' },
      'atk',
      undefined,
      core_common_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackWipeout',
      4,
      { damageType1: 'basic' },
      'atk',
      undefined,
      core_common_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackOopsyDaisy',
      0,
      { damageType1: 'dash' },
      'atk',
      undefined,
      core_common_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DodgeCounterNope',
      0,
      { damageType1: 'dodgeCounter' },
      'atk',
      undefined,
      core_dodgeCounter_common_dmg_,
      m6_detonation_addlMult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackCleanSweep',
      1,
      { damageType1: 'special' },
      'atk',
      undefined,
      core_common_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackCleanSweep',
      2,
      { damageType1: 'special' },
      'atk',
      undefined,
      m6_detonation_addlMult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackSkirtAlert',
      1,
      { damageType1: 'exSpecial' },
      'atk',
      undefined,
      core_common_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackSkirtAlert',
      2,
      { damageType1: 'exSpecial' },
      'atk',
      undefined,
      m6_detonation_addlMult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'ChainAttackSorry',
      0,
      { damageType1: 'chain' },
      'atk',
      undefined,
      core_common_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateVeryVerySorry',
      0,
      { damageType1: 'ult' },
      'atk',
      undefined,
      core_common_dmg_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'QuickAssistEmergencyMeasures',
      0,
      { damageType1: 'quickAssist' },
      'atk',
      undefined,
      core_quickAssist_common_dmg_,
      m6_detonation_addlMult_
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'AssistFollowUpQuickSweep',
      0,
      { damageType1: 'assistFollowUp' },
      'atk',
      undefined,
      core_assistFollowUp_common_dmg_,
      m6_detonation_addlMult_
    )
  ),

  // Buffs
  registerBuff(
    'core_common_dmg_',
    core_common_dmg_,
    undefined,
    undefined,
    false
  ),
  listHitBonus('core_dodgeCounter_common_dmg_', core_dodgeCounter_common_dmg_),
  listHitBonus('core_quickAssist_common_dmg_', core_quickAssist_common_dmg_),
  // Below Mindscape 6 this equals `core_common_dmg_`
  listHitBonus(
    'core_assistFollowUp_common_dmg_',
    core_assistFollowUp_common_dmg_,
    6
  ),
  registerBuff(
    'ability_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(
        sum(
          team.common.count.physical,
          team.common.count.withFaction('VictoriaHousekeepingCo')
        ),
        3,
        isStunned.ifOn(percent(dm.ability.common_dmg_))
      )
    )
  ),
  registerBuff(
    'm1_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 1, chain_ult_hit.ifOn(percent(dm.m1.common_dmg_)))
    )
  ),
  registerBuff(
    'm2_physical_resRed_',
    enemyDebuff.common.resRed_.physical.add(
      cmpGE(
        char.mindscape,
        2,
        prod(exSpecial_chain_ult_hits, percent(dm.m2.physical_resRed_))
      )
    )
  ),
  listHitBonus('m6_detonation_addlMult_', m6_detonation_addlMult_, 6)
)
export default sheet
