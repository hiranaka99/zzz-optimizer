import {
  cmpGE,
  cmpNE,
  constant,
  max,
  min,
  prod,
  subscript,
  sum,
  tagVal,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Jane'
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
import { gnawed } from '../janeConditionals'
import {
  anomalyCritBuff,
  dmgDazeAndAnomOverride,
  enhancedAttackGate,
  entriesForChar,
  gainedTypeOverride,
  getBaseTag,
  mindscapeGate,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Jane'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { enemy_suffering_anomaly, passion, assault_or_disorder_triggered } =
  allBoolConditionals(key)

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
      ...enhancedAttackGate(passion)
    ),
    // Both also count as Dash Attacks from Potential Lv. 1.
    // Same file, 270-274 and 1177-1181.
    gainedTypeOverride(
      dm,
      'basic',
      'BasicAttackDancingBlades',
      5,
      { ...baseTag, damageType1: 'basic' },
      { damageType2: 'dash' },
      cmpGE(char.potential, 1, 1)
    ),
    gainedTypeOverride(
      dm,
      'special',
      'EXSpecialAttackAerialSweepClearout',
      0,
      { ...baseTag, damageType1: 'exSpecial' },
      { damageType2: 'dash' },
      cmpGE(char.potential, 1, 1)
    )
  ),

  ...customDmg(
    'm6_additional_dmg',
    { ...baseTag, damageType1: 'elemental' },
    ...mindscapeGate(6, statScaledBaseDmg(own.final.anomProf, dm.m6.dmg))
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
  // Gnawed's CRIT needs a hit of the Strike (Assault) group, 35. Disorder has
  // its own group, 38. That Jane's effects skip Disorder is inferred from this,
  // not measured: a Physical Disorder hit might carry Strike too.
  // Vortex has its own group too, 40. It stays covered, like Phoenix's Sear, but
  // that is also unconfirmed for Jane.
  // https://github.com/hiranaka99/zzz-optimizer/issues/305
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/AvatarAbility/JaneDoeAbility/JaneDoe_UniqueSkill.json#L424-L450
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/BuffGroupTemplateTb.json#L691-L695
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/BuffGroupTemplateTb.json#L754-L758
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/BuffGroupTemplateTb.json#L793-L794
  ...anomalyCritBuff(
    'core_assault_crit_',
    teamBuff.combat.anom_crit_.physical,
    gnawed.ifOn(
      sum(
        percent(subscript(char.core, dm.core.assault_crit_)),
        prod(
          own.final.anomProf,
          percent(subscript(char.core, dm.core.assault_crit_step))
        )
      )
    )
  ),
  ...anomalyCritBuff(
    'core_assault_crit_dmg_',
    teamBuff.combat.anom_crit_dmg_.physical,
    gnawed.ifOn(subscript(char.core, dm.core.assault_crit_dmg_))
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
  // Awakened Potential: Lethal Dance, HakushinData c89ce79,
  // character/1261.json:2121-2170. The game takes only Jane's own Strike
  // (Assault) hits, without Vortex (Catalysis) and extra Anomaly hits, such as
  // Abloom. So this goes to her Assault hit alone, unlike `anomalyCritBuff`. The
  // text and the config don't ask for Gnawed: another source of Assault CRIT
  // Rate is enough, such as Phoenix's Sear.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/JaneDoe_Awaken_Math.json#L9-L49
  // Abloom carries the excluded tag, e.g. Vivian's:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/VivianAbility/Vivian_UniqueSkill.json#L349-L357
  registerBuff(
    'potential_assault_crit_dmg_',
    ownBuff.combat.anom_crit_dmg_.physical
      .name('anomalyDmgInst')
      .add(percent(subscript(char.potential, dm.potential.assault_crit_dmg_)))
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
  // Covers Jane's direct hits (OnBeingHit) and Strike damage
  // (OnBuffDamageBeingHit), so not Disorder. That is inferred, and Vortex is
  // unconfirmed, see the Core CRIT above. Check the hit's own type: Onslaught
  // has two damage types, and a buff for each type would apply twice.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/AvatarAbility/JaneDoeAbility/JaneDoe_UniqueSkill.json#L220-L236
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/AvatarAbility/JaneDoeAbility/JaneDoe_UniqueSkill.json#L475-L495
  registerBuff(
    'm2_defIgn_',
    ownBuff.combat.defIgn_.add(
      cmpNE(
        tagVal('damageType1'),
        'disorder',
        cmpGE(char.mindscape, 2, gnawed.ifOn(dm.m2.defIgn_))
      )
    )
  ),
  registerBuff(
    'm2_assault_defIgn_',
    notOwnBuff.combat.defIgn_.physical.addWithDmgType(
      'anomaly',
      cmpGE(char.mindscape, 2, gnawed.ifOn(dm.m2.defIgn_))
    )
  ),
  ...anomalyCritBuff(
    'm2_assault_crit_dmg_',
    teamBuff.combat.anom_crit_dmg_.physical,
    cmpGE(char.mindscape, 2, gnawed.ifOn(dm.m2.assault_crit_dmg_))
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
