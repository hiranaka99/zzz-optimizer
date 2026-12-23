import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpGE,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Yuzuha'
import {
  allBoolConditionals,
  allNumConditionals,
  customDmg,
  enemyDebuff,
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
  dmgDazeAndAnomOverride,
  dynamicAttributeOverride,
  entriesForChar,
  mindscapeGate,
  registerAllDmgDazeAndAnom,
} from '../util'
import { flavorMatchAttribute } from '../yuzuhaFlavorMatch'

const key: CharacterKey = 'Yuzuha'

const { char } = own

const { tanuki_wish, sweet_scare, exSpecial_ult_hit } = allBoolConditionals(key)
const { powerful_shell_hits } = allNumConditionals(
  key,
  true,
  0,
  dm.m6.max_stacks
)

const ability_check = (node: NumNode) =>
  cmpGE(
    sum(
      team.common.count.withSpecialty('anomaly'),
      team.common.count.withFaction('SpookShack')
    ),
    2,
    node
  )

const basic_anomBuildup_ = ownBuff.combat.anomBuildup_.addWithDmgType(
  'basic',
  sum(percent(0.07), prod(char.basic, percent(0.015)))
)

// "Tanuki Kama inherits Yuzuha's initial ATK": the summon copies only Attack,
// from her stats outside combat (`MasterBorn`). Whether it ignores her CRIT and
// DMG Bonus is unverified (#466), so both still apply.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1411.json#L292
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_SummonKuriaki_Default.json#L4-L11
const tanukiHelperHit = (hit: number) =>
  dmgDazeAndAnomOverride(
    dm,
    'basic',
    'BasicAttackTanukiHelper',
    hit,
    { attribute: 'physical', damageType1: 'basic' },
    own.initial.atk
  )

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic Attack Hard Candy Shot is aftershock
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackHardCandyShot',
      0,
      {
        damageType1: 'basic',
        damageType2: 'aftershock',
      },
      'atk'
    ),
    // Coordinated Attack and Auto-Attack
    tanukiHelperHit(0),
    tanukiHelperHit(1),
    // Flavor Match changes the attribute of both hits. No source mentions their
    // Anomaly Buildup: it is taken to follow, since the attack itself changes.
    // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1411.json#L967
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_MapleScar.json#L232-L262
    dynamicAttributeOverride(
      dm,
      'basic',
      'BasicAttackSugarburstSparkles',
      0,
      { damageType1: 'basic' },
      flavorMatchAttribute,
      ...basic_anomBuildup_
    ),
    dynamicAttributeOverride(
      dm,
      'basic',
      'BasicAttackSugarburstSparklesMax',
      0,
      { damageType1: 'basic' },
      flavorMatchAttribute,
      ...basic_anomBuildup_
    )
  ),

  // The powerful shells are Assist Follow-Up hits: M4's file lists both shell
  // attacks next to that skill's other hits. Their skill row is an Assist one
  // (category 6) with 0 Daze and 0 Anomaly Buildup, so M4's Anomaly Buildup Rate
  // has nothing to raise and only DMG is listed.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_Talent_03.json#L17-L63
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AvatarSkillTemplateTb.json#L30031-L30060
  ...customDmg(
    'm6_dmg',
    {
      attribute: 'physical',
      damageType1: 'assistFollowUp',
      skillType1: 'assistSkill',
    },
    ...mindscapeGate(6, statScaledBaseDmg(own.final.atk, dm.m6.dmg))
  ),

  // Buffs
  registerBuff(
    'basic_anomBuildup_',
    basic_anomBuildup_,
    undefined,
    false,
    false
  ),
  registerBuff(
    'core_atk',
    teamBuff.combat.atk.add(
      tanuki_wish.ifOn(
        min(
          subscript(char.core, dm.core.max_atk),
          prod(own.initial.atk, percent(dm.core.atk))
        )
      )
    )
  ),
  registerBuff(
    'core_common_dmg_',
    teamBuff.combat.common_dmg_.add(tanuki_wish.ifOn(dm.core.common_dmg_))
  ),
  registerBuff(
    'ability_anomBuildup_',
    teamBuff.combat.anomBuildup_.add(
      ability_check(
        tanuki_wish.ifOn(
          min(
            prod(
              max(0, sum(own.final.anomMas, -dm.ability.anomMas_threshold)),
              percent(dm.ability.anomBuildup_)
            ),
            percent(dm.ability.max_anomBuildup_)
          )
        )
      )
    )
  ),
  registerBuff(
    'ability_anomaly_buff_',
    teamBuff.combat.buff_.addWithDmgType(
      'anomaly',
      ability_check(
        tanuki_wish.ifOn(
          min(
            prod(
              max(0, sum(own.final.anomMas, -dm.ability.anomMas_threshold)),
              percent(dm.ability.anomaly_disorder_dmg_),
              cmpGE(char.mindscape, 1, percent(dm.m1.buffInc_), percent(1))
            ),
            prod(
              percent(dm.ability.max_anomaly_disorder_dmg_),
              cmpGE(char.mindscape, 1, percent(dm.m1.buffInc_), percent(1))
            )
          )
        )
      )
    )
  ),
  registerBuff(
    'ability_disorder_buff_',
    teamBuff.combat.buff_.addWithDmgType(
      'disorder',
      ability_check(
        tanuki_wish.ifOn(
          min(
            prod(
              max(0, sum(own.final.anomMas, -dm.ability.anomMas_threshold)),
              percent(dm.ability.anomaly_disorder_dmg_),
              cmpGE(char.mindscape, 1, percent(dm.m1.buffInc_), percent(1))
            ),
            prod(
              percent(dm.ability.max_anomaly_disorder_dmg_),
              cmpGE(char.mindscape, 1, percent(dm.m1.buffInc_), percent(1))
            )
          )
        )
      )
    )
  ),
  registerBuff(
    'm1_resRed_',
    enemyDebuff.common.resRed_.add(
      cmpGE(char.mindscape, 1, sweet_scare.ifOn(percent(dm.m1.resRed_)))
    )
  ),
  registerBuff(
    'm2_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      cmpGE(
        char.mindscape,
        2,
        exSpecial_ult_hit.ifOn(percent(dm.m2.common_dmg_))
      )
    )
  ),
  registerBuff(
    'm2_anomBuildup_',
    teamBuff.combat.anomBuildup_.add(
      cmpGE(
        char.mindscape,
        2,
        exSpecial_ult_hit.ifOn(percent(dm.m2.anomBuildup_))
      )
    )
  ),
  registerBuff(
    'm4_assistFollowUp_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'assistFollowUp',
      cmpGE(char.mindscape, 4, percent(dm.m4.assistFollowUp_dmg_))
    )
  ),
  registerBuff(
    'm4_assistFollowUp_anomBuildup_',
    ownBuff.combat.anomBuildup_.addWithDmgType(
      'assistFollowUp',
      cmpGE(char.mindscape, 4, percent(dm.m4.assistFollowUp_anomBuildup_))
    )
  ),
  registerBuff(
    'm6_addl_disorder_',
    teamBuff.combat.addl_disorder_.add(
      cmpGE(
        char.mindscape,
        6,
        prod(powerful_shell_hits, percent(dm.m6.add_disorder_))
      )
    )
  )
)
export default sheet
