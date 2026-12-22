import {
  cmpGE,
  max,
  type NumNode,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Promeia'
import {
  allBoolConditionals,
  enemyDebuff,
  namedEntries,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import { abloomSource, listAbloom } from '../abloomSource'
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

const {
  exSpecialUsed,
  presumptionOfGuilt,
  mercilessJudgmentAbloom,
  hangingJudgmentAbloom,
  glaciatingImpalementAbloom,
} = allBoolConditionals(key)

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
// squad `defIgn_` would miss Aria's Abloom: that hit leaves out DEF
// ignores that cover only Abloom.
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

// Each of Promeia's Ablooms is its own attack with its own
// OverrideFinalDamageRatio, so its multiplier replaces the Anomaly's on every
// attribute.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_UniqueSkill.json#L117-L230
// M2 adds to the Merciless Judgment multiplier only:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_UniqueSkill.json#L80-L87
const mercilessJudgmentMult = percent(
  subscript(char.core, dm.core.mercilessJudgment_anom_mv_mult_)
)
const m2_mercilessJudgmentMult = cmpGE(
  char.mindscape,
  2,
  percent(dm.m2.mercilessJudgment_anom_mv_mult_)
)
// These two are only in the skill text and the runtime table, not in the
// generated parameters: `AS_QTE_Abloom_DamageRatio` (Chain Attack: Hanging
// Judgment) and `AS_EXQTE_Abloom_DamageRatio` (Ultimate: Glaciating
// Impalement). They are the same at every Core Skill level.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1541.json#L1132-L1137
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/FileCfg/AbilityConfigTemplateTb.json#L17103-L17235
const hangingJudgmentMult = percent(1)
const glaciatingImpalementMult = percent(2.5)
// M6's extra Abloom comes "when Promeia consumes Trial by Cold to trigger
// Abloom", so it shares Merciless Judgment's setting. Its 15s cooldown isn't
// modelled.
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1541.json#L1767
// In the game data only one of Merciless Judgment's two finishing hits
// (`..._02_03_Fast`) triggers it. The text doesn't mention a difference.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Promeia_Talent_04.json#L30-L93
const m6AbloomActive = (value: number | NumNode) =>
  cmpGE(char.mindscape, 6, mercilessJudgmentAbloom.ifOn(value))
const m6AbloomMult = percent(dm.m6.abloom_anom_mv_mult_)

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

  abloomSource({
    name: 'mercilessJudgmentAbloomDmg',
    owner: key,
    active: mercilessJudgmentAbloom.ifOn(1),
    multiplier: sum(mercilessJudgmentMult, m2_mercilessJudgmentMult),
  }),
  listAbloom(
    'mercilessJudgment_abloom_anom_mv_mult_',
    'anom_mv_mult_',
    mercilessJudgmentAbloom.ifOn(mercilessJudgmentMult)
  ),
  abloomSource({
    name: 'hangingJudgmentAbloomDmg',
    owner: key,
    active: hangingJudgmentAbloom.ifOn(1),
    multiplier: hangingJudgmentMult,
  }),
  listAbloom(
    'hangingJudgment_abloom_anom_mv_mult_',
    'anom_mv_mult_',
    hangingJudgmentAbloom.ifOn(hangingJudgmentMult)
  ),
  abloomSource({
    name: 'glaciatingImpalementAbloomDmg',
    owner: key,
    active: glaciatingImpalementAbloom.ifOn(1),
    multiplier: glaciatingImpalementMult,
  }),
  listAbloom(
    'glaciatingImpalement_abloom_anom_mv_mult_',
    'anom_mv_mult_',
    glaciatingImpalementAbloom.ifOn(glaciatingImpalementMult)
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
  listAbloom(
    'm2_mercilessJudgment_abloom_anom_mv_mult_',
    'anom_mv_mult_',
    mercilessJudgmentAbloom.ifOn(m2_mercilessJudgmentMult)
  ),
  abloomSource({
    name: 'promeiaM6AbloomDmg',
    owner: key,
    active: m6AbloomActive(1),
    multiplier: m6AbloomMult,
  }),
  listAbloom(
    'm6_abloom_anom_mv_mult_',
    'anom_mv_mult_',
    m6AbloomActive(m6AbloomMult)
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
  namedEntries(
    'm6_resIgn_',
    ...(['anomaly', 'disorder'] as const).map((type) =>
      ownBuff.combat.resIgn_.addWithDmgType(type, m6_resIgn_)
    )
  )
)
export default sheet
