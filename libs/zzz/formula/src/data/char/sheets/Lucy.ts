import {
  cmpGE,
  min,
  type NumNode,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Lucy'
import { summonCritMult } from '../../common/summonDmg'
import {
  allBoolConditionals,
  hitDmgPart,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  team,
  teamBuff,
} from '../../util'
import {
  customSummonDmg,
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
  summonHitOverride,
} from '../util'

const key: CharacterKey = 'Lucy'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { cheerOn } = allBoolConditionals(key)

const core_atk = ownBuff.combat.atk.add(
  cheerOn.ifOn(
    min(
      prod(
        600,
        sum(percent(subscript(char.core, dm.core.cheer_on)), percent(-1))
      ),
      prod(
        sum(
          prod(
            sum(percent(0.13), prod(char.special, percent(0.008))),
            own.initial.atk
          ),
          40,
          prod(char.special, 4)
        ),
        sum(percent(subscript(char.core, dm.core.cheer_on)), percent(-1))
      )
    )
  )
)
const m4_crit_dmg_ = cmpGE(
  char.mindscape,
  4,
  cheerOn.ifOn(percent(dm.m4.crit_dmg_))
)

// The guard boars are summons with stats of their own. They inherit her ATK,
// Impact and Anomaly Proficiency, and with her Additional Ability also her CRIT
// Rate and CRIT DMG as they are on entering combat. Cheer On! and Mindscape 4
// then buff the boars themselves.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1151.json#L1772-L1773
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LucyAbility/Lucy_Summon_00.json#L5-L26
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LucyAbility/Lucy_Summon_00_Pair.json#L5-L36
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/LucyAbility/Lucy_Encourage.json#L130-L210
//
// Two combat logs of the 3.3.4 beta confirm it on all 589 of their hits, 144 of
// them the Mindscape 6 explosion (skill 1151027). None has DMG Bonus, PEN or PEN
// Ratio, though her own hits do. In the first log Lucy's 117.2% CRIT DMG gains
// 10% from Mindscape 4 and 30% from Norma. The boars only gain the 10%.
//
// Unverified, as neither log has a case of it:
// - RES and DEF ignore. Leaving them out rests on the inherited stats alone.
// - ATK that only Lucy gains in combat. The logged boars have the squad's ATK
//   buffs, so they read her final ATK, which includes hers.
// https://assets.analytics.moe/runs/run_1793285730303_yqd51zn/combat-log.json
// https://assets.analytics.moe/runs/run_1791770115104_r4uc9j0/combat-log.json
const abilityCheck = (value: NumNode, otherwise?: NumNode) =>
  cmpGE(
    sum(
      team.common.count.fire,
      team.common.count.withFaction('SonsOfCalydon'),
      team.common.count.withSpecialty('rupture')
    ),
    3,
    value,
    otherwise
  )
const boar_crit_ = own.initial.crit_
const boar_crit_dmg_ = sum(
  own.initial.crit_dmg_,
  hitDmgPart('m4CritDmg', m4_crit_dmg_)
)
const boarCritMult = abilityCheck(
  summonCritMult(boar_crit_, boar_crit_dmg_),
  percent(1)
)
const boarHit = (
  ability: 'GuardBoarsToArms' | 'GuardBoarsSpinningSwing',
  hitNumber: number
) =>
  summonHitOverride(
    dm,
    'basic',
    ability,
    hitNumber,
    { attribute: 'physical', damageType1: 'basic' },
    boarCritMult,
    core_atk
  )

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Guard Boars attacks are physical
    boarHit('GuardBoarsToArms', 0),
    boarHit('GuardBoarsToArms', 1),
    boarHit('GuardBoarsToArms', 2),
    boarHit('GuardBoarsSpinningSwing', 0),
    // Basic attack 1-2 and 4 hits are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLadysBat',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLadysBat',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackLadysBat',
      3,
      { damageType1: 'basic' },
      'atk'
    ),
    // Dash attacks is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackFearlessBoar',
      0,
      { damageType1: 'dash' },
      'atk'
    )
  ),

  // A guard boar deals it, see `boarHit`
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1151.json#L1822
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AvatarSkillTemplateTb.json#L11652-L11655
  ...customSummonDmg(
    'm6_dmg',
    { ...baseTag, damageType1: 'elemental' },
    cmpGE(char.mindscape, 6, statScaledBaseDmg(own.final.atk, dm.m6.dmg)),
    boarCritMult,
    { cond: cmpGE(char.mindscape, 6, 'infer', '') },
    core_atk
  ),

  // Buffs
  registerBuff(
    'exSpecial_atk',
    teamBuff.combat.atk.add(
      cheerOn.ifOn(
        min(
          600,
          sum(
            prod(
              sum(percent(0.13), prod(char.special, percent(0.008))),
              own.initial.atk
            ),
            40,
            prod(char.special, 4)
          )
        )
      )
    )
  ),
  registerBuff('core_atk', core_atk, undefined, undefined, false),
  // What the guard boars have, for show. `boarCritMult` applies it to their hits
  registerBuff(
    'ability_crit_',
    ownBuff.final.crit_.add(abilityCheck(boar_crit_)),
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'ability_crit_dmg_',
    ownBuff.final.crit_dmg_.add(abilityCheck(boar_crit_dmg_)),
    undefined,
    undefined,
    false
  ),
  registerBuff('m4_crit_dmg_', teamBuff.combat.crit_dmg_.add(m4_crit_dmg_))
)
export default sheet
