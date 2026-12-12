import {
  cmpGE,
  constant,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  customDmg,
  notOwnBuff,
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
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Jane'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

const {
  enemy_suffering_anomaly,
  passion,
  gnawed,
  assault_or_disorder_triggered,
} = allBoolConditionals(key)

const onslaughtActive = passion.ifOn(cmpGE(char.potential, 1, 1))

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // ZZZ 3.4, HakushinData c89ce79, character/1261.json:1183-1186,
    // 1305-1360, 2110-2120. Energy is managed by the player.
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackAerialSweepOnslaught',
      0,
      { ...baseTag, damageType1: 'exSpecial', damageType2: 'dash' },
      'atk',
      { cond: cmpGE(onslaughtActive, 1, 'infer', '') },
      // Flat DMG is added after the conditional Base DMG.
      ownBuff.formula.standardDmg.add(onslaughtActive)
    )
  ),

  ...customDmg(
    'm6_additional_dmg',
    { ...baseTag, damageType1: 'elemental' },
    cmpGE(char.mindscape, 6, statScaledBaseDmg(own.final.anomProf, dm.m6.dmg))
  ),

  // Buffs
  registerBuff(
    'passion_physical_anomBuildup_',
    ownBuff.combat.anomBuildup_.physical.add(passion.ifOn(percent(0.25))) // No data in dm
  ),
  registerBuff(
    'passion_atk',
    ownBuff.combat.atk.add(
      passion.ifOn(
        min(
          prod(max(0, sum(own.final.anomProf, constant(-120))), constant(2)),
          constant(600)
        )
      ) // No data in dm
    )
  ),
  registerBuff(
    'core_assault_crit_',
    teamBuff.combat.anom_crit_.physical.add(
      gnawed.ifOn(
        sum(
          percent(subscript(char.core, dm.core.assault_crit_)),
          prod(
            own.final.anomProf,
            percent(subscript(char.core, dm.core.assault_crit_step))
          )
        )
      )
    )
  ),
  registerBuff(
    'core_assault_crit_dmg_',
    teamBuff.combat.anom_crit_dmg_.physical.add(
      gnawed.ifOn(subscript(char.core, dm.core.assault_crit_dmg_))
    )
  ),
  registerBuff(
    'ability_physical_anomBuildup_',
    ownBuff.combat.anomBuildup_.physical.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('anomaly'),
          team.common.count.withFaction(
            'CriminalInvestigationSpecialResponseTeam'
          )
        ),
        3,
        sum(
          percent(dm.ability.physical_anomBuildup_),
          enemy_suffering_anomaly.ifOn(
            percent(dm.ability.additional_physical_anomBuildup_)
          )
        )
      )
    )
  ),
  registerBuff(
    'm1_physical_anomBuildup_',
    ownBuff.combat.anomBuildup_.physical.add(
      cmpGE(char.mindscape, 1, passion.ifOn(dm.m1.physical_anomBuildup_))
    )
  ),
  registerBuff(
    'm1_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(
        char.mindscape,
        1,
        passion.ifOn(
          min(
            percent(dm.m1.max_dmg_),
            prod(own.final.anomProf, percent(dm.m1.anomProf_step))
          )
        )
      )
    )
  ),
  registerBuff(
    'm2_defIgn_',
    ownBuff.combat.defIgn_.add(
      cmpGE(char.mindscape, 2, gnawed.ifOn(dm.m2.defIgn_))
    )
  ),
  registerBuff(
    'm2_assault_defIgn_',
    notOwnBuff.combat.defIgn_.physical.addWithDmgType(
      'anomaly',
      cmpGE(char.mindscape, 2, gnawed.ifOn(dm.m2.defIgn_))
    )
  ),
  registerBuff(
    'm2_assault_crit_dmg_',
    teamBuff.combat.anom_crit_dmg_.physical.add(
      cmpGE(char.mindscape, 2, gnawed.ifOn(dm.m2.assault_crit_dmg_))
    )
  ),
  registerBuff(
    'm4_anomaly_dmg_',
    teamBuff.combat.buff_.addWithDmgType(
      'anomaly',
      cmpGE(
        char.mindscape,
        4,
        assault_or_disorder_triggered.ifOn(dm.m4.anomaly_dmg_)
      )
    )
  ),
  registerBuff(
    'm6_crit_',
    ownBuff.combat.crit_.add(
      cmpGE(char.mindscape, 6, passion.ifOn(dm.m6.crit_))
    )
  ),
  registerBuff(
    'm6_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 6, passion.ifOn(dm.m6.crit_dmg_))
    )
  )
)
export default sheet
