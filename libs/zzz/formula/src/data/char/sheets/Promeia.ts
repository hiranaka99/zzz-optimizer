import {
  cmpGE,
  max,
  type NumNode,
  prod,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Promeia'
import {
  allBoolConditionals,
  enemyDebuff,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Promeia'

const { char } = own

// Core Passive: Thief of Flames. It reads out-of-combat Anomaly Mastery
// (`property(ElementAbnormalPower)`, not `ElementAbnormalPower_Battle`), with
// no rounding and no cap.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_EnhanceControl.json#L403-L423
const anomMasOverThreshold = max(
  0,
  sum(own.initial.anomMas, -dm.core.anomMas_threshold)
)

const { exSpecialUsed, presumptionOfGuilt } = allBoolConditionals(key)

/** `node` if the squad has another Anomaly or Support Agent, else 0 */
const abilityCheck = (node: NumNode) =>
  cmpGE(
    sum(
      team.common.count.withSpecialty('anomaly'),
      team.common.count.withSpecialty('support')
    ),
    2,
    node
  )

// Presumption of Guilt sits on the enemy. Its `OnBuffDamageBeingHit` ignores DEF
// for any hit tagged Abloom, whoever deals it.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_MathSkill.json#L152-L190
// So it's an enemy debuff, which adds to `defIgn_` in the DEF Multiplier. A
// squad `defIgn_` would miss Aria's Abloom: that hit skips Abloom-only DEF
// ignores, since Phoenix's M6 covers only Phoenix's own.
// The same file has a DEF ignore tied to M2 (#L62-L98). It's left out: the kit
// text doesn't mention it, and the runtime values below don't set it.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L17236-L17254
const guiltDefIgn = (name: string, value: NumNode) =>
  registerBuff(
    name,
    enemyDebuff.common.defRed_.addWithDmgType(
      'abloom',
      abilityCheck(presumptionOfGuilt.ifOn(value))
    )
  )

const m6_resIgn_ = cmpGE(char.mindscape, 6, percent(dm.m6.resIgn_))

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // The Core Passive adds in-combat AP (`Actor_ElementMysteryDelta`).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_EnhanceControl.json#L459-L461
  registerBuff(
    'core_anomProf',
    ownBuff.combat.anomProf.add(
      prod(anomMasOverThreshold, dm.core.anomProf_per_anomMas)
    )
  ),
  // `Actor_BuffDamageRatio` on every squad member's Abloom hits, so it
  // multiplies separately from DMG Bonus.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_EnhanceControl.json#L489-L510
  registerBuff(
    'core_abloom_buff_',
    teamBuff.combat.buff_.addWithDmgType(
      'abloom',
      prod(anomMasOverThreshold, percent(dm.core.abloom_buff_per_anomMas))
    )
  ),

  // Additional Ability
  registerBuff(
    'ability_ice_anomBuildup_',
    ownBuff.combat.anomBuildup_.ice.add(
      abilityCheck(exSpecialUsed.ifOn(percent(dm.ability.ice_anomBuildup_)))
    )
  ),
  ...guiltDefIgn('ability_abloom_defIgn_', percent(dm.ability.abloom_defIgn_)),

  // Mindscapes
  ...guiltDefIgn(
    'm1_abloom_defIgn_',
    cmpGE(char.mindscape, 1, percent(dm.m1.abloom_defIgn_))
  ),
  // Mindscape 2 also adds in-combat AP.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_Talent_02.json#L73-L79
  registerBuff(
    'm2_anomProf',
    ownBuff.combat.anomProf.add(cmpGE(char.mindscape, 2, dm.m2.anomProf))
  ),
  // M6's hook covers all Anomaly damage Promeia deals, and only that:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_Talent_04.json#L150-L165
  // Unconfirmed, both for Abloom made from another Agent's Anomaly (#406):
  // - Promeia triggers it from a teammate's Anomaly: the ignore is left out, so
  //   that Abloom may be too low.
  // - A teammate triggers it from Promeia's Anomaly: the ignore applies, as all
  //   of Promeia's bonuses do on that hit, so that Abloom may be too high.
  // List the buff once with no damage type, so the sheet shows its value.
  registerBuff(
    'm6_resIgn_',
    ownBuff.combat.resIgn_.add(m6_resIgn_),
    undefined,
    undefined,
    false
  ),
  ...(['anomaly', 'disorder'] as const).flatMap((type) =>
    ownBuff.combat.resIgn_.addWithDmgType(type, m6_resIgn_)
  )
)
export default sheet
