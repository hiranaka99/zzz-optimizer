import {
  cmpGE,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Alice'
import { primaryAnomaly } from '../../common/anomaly'
import {
  disorderRemaining,
  recipientTimePassed,
} from '../../common/vortexTiming'
import {
  allBoolConditionals,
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
  anomalyShareDmg,
  dmgDazeAndAnomOverride,
  entriesForChar,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Alice'

const { char } = own

const { assault_triggered } = allBoolConditionals(key)

/** `AS_StrikeRemainTime_Max`: the most seconds her Disorder bonus counts */
const maxDisorderSeconds = 10

// Only the enhanced 5th hit of Basic Attack: Celestial Overture, row 5
// (HakushinData c89ce79, character/1401.json:409-433). The game matches its
// attack properties and adds 25%:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Alice_Talent_03.json#L28-L46
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L13171-L13174
const m4_basic_anomBuildup_ = ownBuff.combat.anomBuildup_.addWithDmgType(
  'basic',
  cmpGE(char.mindscape, 4, percent(dm.m4.physical_anomBuildup_))
)
const m6_crit_ = ownBuff.combat.crit_.add(cmpGE(char.mindscape, 6, percent(1)))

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
      'BasicAttackCelestialOverture',
      5,
      { damageType1: 'basic' },
      'atk',
      undefined,
      ...m4_basic_anomBuildup_
    )
  ),

  // One of the hits Alice deals every 0.95s while any squad member's Physical
  // Anomaly lasts, equal to 2.5% of it (HakushinData c89ce79,
  // character/1401.json:1620).
  // The game triggers it as another Strike (Assault) hit, with Alice as the
  // attacker, so it leaves the original Assault alone. The ratio is 0.025.
  // Unconfirmed: whose stats the original uses when a teammate inflicted it.
  // This takes Alice's own Assault.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Alice_UniqueSkill.json#L295-L306
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L13209-L13211
  ...anomalyShareDmg('core_tick_dmg', 'physical', percent(dm.core.dmg)),
  ...customDmg(
    'm6_dmg',
    { attribute: 'physical', damageType1: 'elemental' },
    cmpGE(char.mindscape, 6, statScaledBaseDmg(own.final.anomProf, dm.m6.dmg)),
    undefined,
    m6_crit_
  ),

  // Buffs
  // 18% for each second left on the Physical Anomaly, up to 180%. The game
  // reads the time left on the Anomaly itself, so extensions count too:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Alice_Strike_Monster.json#L213-L259
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L13214-L13217
  registerBuff(
    'core_addl_disorder_',
    teamBuff.combat.addl_disorder_.physical.add(
      prod(
        min(
          disorderRemaining('physical', 10, {
            timePassed: recipientTimePassed,
          }),
          maxDisorderSeconds
        ),
        percent(dm.core.addl_disorder_)
      )
    )
  ),
  registerBuff(
    'core_physical_anomBuildup_',
    ownBuff.combat.anomBuildup_.physical.add(
      assault_triggered.ifOn(
        percent(subscript(char.core, dm.core.physical_anomBuildup_))
      )
    )
  ),
  registerBuff(
    'ability_anomProf',
    ownBuff.combat.anomProf.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('anomaly'),
          team.common.count.withSpecialty('support')
        ),
        2,
        prod(
          max(0, sum(own.final.anomMas, -dm.ability.anomMas_threshold)),
          percent(dm.ability.anomProf)
        )
      )
    )
  ),
  registerBuff(
    'm1_defRed_',
    enemyDebuff.common.defRed_.add(
      cmpGE(char.mindscape, 1, assault_triggered.ifOn(percent(dm.m1.defRed_)))
    )
  ),
  registerBuff(
    'm2_physical_anomaly_buff_',
    // Strike only. Vortex reads Anomaly as a secondary type for generic bonuses.
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Alice_Talent_02.json#L202-L215
    teamBuff.combat.buff_.physical
      .withTag(primaryAnomaly)
      .add(cmpGE(char.mindscape, 2, percent(dm.m2.physical_buff_)))
  ),
  registerBuff(
    'm2_physical_disorder_buff_',
    teamBuff.combat.buff_.physical.addWithDmgType(
      'disorder',
      cmpGE(char.mindscape, 2, percent(dm.m2.disorder_buff_))
    )
  ),
  registerBuff(
    'm4_physical_resIgn_',
    // 10%, on every hit and on Anomaly DMG:
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Alice_Talent_03.json#L13-L27
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L13171-L13174
    ownBuff.combat.resIgn_.physical.add(
      cmpGE(char.mindscape, 4, percent(dm.m4.physical_resIgn_))
    )
  ),
  registerBuff(
    'm4_basic_anomBuildup_',
    m4_basic_anomBuildup_,
    undefined,
    undefined,
    false
  ),
  registerBuff('m6_crit_', m6_crit_, undefined, undefined, false)
)
export default sheet
