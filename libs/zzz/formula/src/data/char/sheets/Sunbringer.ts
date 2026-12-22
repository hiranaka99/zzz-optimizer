import { isIn, objKeyMap } from '@genshin-optimizer/common/util'
import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpEq,
  cmpGE,
  cmpGT,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allSkillKeys } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Sunbringer'
import type { SkillParam } from '@genshin-optimizer/zzz/stats/character'
import {
  allBoolConditionals,
  allListConditionals,
  allNumConditionals,
  customDerivedDmg,
  hitDmg,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  target,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Sunbringer'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { eternalDay, allWishesUnited } = allBoolConditionals(key)

// Only Eldreda's and Lindverne's Assist Follow-Ups are buffed, not Dracaene's
const core_assistFollowUp_dmg_ = ownBuff.combat.dmg_.addWithDmgType(
  'assistFollowUp',
  percent(dm.core.assistFollowUp_dmg_)
)
const core_assistFollowUp_gashBuildup_ =
  ownBuff.combat.gashBuildup_.addWithDmgType(
    'assistFollowUp',
    percent(dm.core.assistFollowUp_gashBuildup_)
  )

const hits = registerAllDmgDazeAndAnom(
  key,
  dm,
  // Maim triggered by the finishing heavy attack of the 4th Basic Attack
  dmgDazeAndAnomOverride(
    dm,
    'basic',
    'BasicAttackThornbreak',
    4,
    { ...baseTag, damageType1: 'maim', skillType1: 'basicSkill' },
    'def'
  ),
  dmgDazeAndAnomOverride(
    dm,
    'basic',
    'BasicAttackFlagbearer',
    4,
    { ...baseTag, damageType1: 'maim', skillType1: 'basicSkill' },
    'def'
  ),
  dmgDazeAndAnomOverride(
    dm,
    'assist',
    'AssistFollowUpUnfalteringZeal',
    0,
    { ...baseTag, damageType1: 'assistFollowUp', skillType1: 'assistSkill' },
    'def',
    undefined,
    ...core_assistFollowUp_dmg_,
    ...core_assistFollowUp_gashBuildup_
  ),
  dmgDazeAndAnomOverride(
    dm,
    'assist',
    'AssistFollowUpUnwaveringDevotion',
    0,
    { ...baseTag, damageType1: 'assistFollowUp', skillType1: 'assistSkill' },
    'def',
    undefined,
    ...core_assistFollowUp_dmg_,
    ...core_assistFollowUp_gashBuildup_
  )
)

type EmbermarkAbility =
  | keyof typeof dm.basic
  | keyof typeof dm.special
  | keyof typeof dm.chain
// Skills that build up Embermark from the Core Passive. Any other skill only builds it up from M2
const coreEmbermarkAbilities = [
  'BasicAttackFlagbearerGatheringBlades',
  'EXSpecialAttackNightburnEternalDarknesssDemise',
  'EXSpecialAttackKindledLightTorchOfEternalDay',
  'UltimateFaceTheRoadAheadTogether',
  'UltimateThisWishShallReshapeTheWorld',
] as const satisfies EmbermarkAbility[]
// Skills that can get the one-time M4 accumulation bonus, and their `devoteesPhantom` value
const m4BonusAbilities = {
  EXSpecialAttackKindledLightTorchOfEternalDay: 'torchOfEternalDay',
  UltimateThisWishShallReshapeTheWorld: 'reshapeTheWorld',
} as const satisfies Partial<Record<EmbermarkAbility, string>>
// Skill whose Embermark is applied (and released) a second time by M6
const m6EmbermarkAbility: EmbermarkAbility =
  'UltimateThisWishShallReshapeTheWorld'

// Which skill consumes the M4 bonus. The UI reads the list from the generated metadata
const m4BonusSkills = Object.values(m4BonusAbilities)
const { devoteesPhantom } = allListConditionals(key, m4BonusSkills)
// Number of times each skill builds up Embermark before it is released as Emberburst:
// `<ability>_uses` for the Core Passive skills, `m2_<ability>_uses` for the others,
// and `maimInstances` for Sunbringer's own Maim.
// No maximum: the number of uses depends on the rotation
const embermarkUses = allNumConditionals(key, true, 0)
const { maimInstances } = embermarkUses
// Total Maim DMG dealt by the other squad members before Emberburst
const { teammateMaimDmg } = allNumConditionals(key, false, 0)

// M2 increases all Embermark accumulation
const embermark_mult_ = sum(
  percent(1),
  cmpGE(char.mindscape, 2, percent(dm.m2.embermark_bonus_))
)

/**
 * Embermark built up by `count` uses of a skill, as a share of the DMG it deals
 * @param count Number of times the skill is used
 * @param share Share of the DMG that is built up as Embermark
 * @param dmg DMG dealt by one use of the skill
 * @param bonus_ Accumulation bonus that only applies to one of the uses
 */
function embermark(
  count: NumNode,
  share: number,
  dmg: NumNode,
  bonus_: NumNode | number = 0
) {
  // Checking the count first lets the solver drop the DMG of unused skills
  return cmpGT(
    count,
    0,
    prod(percent(share), sum(prod(count, embermark_mult_), bonus_), dmg)
  )
}

/** One-time M4 accumulation bonus for `ability`, if `devoteesPhantom` picks it */
function m4Bonus_(ability: keyof typeof m4BonusAbilities) {
  const skill = m4BonusAbilities[ability]
  return cmpGE(
    char.mindscape,
    4,
    prod(
      devoteesPhantom.map(
        objKeyMap(m4BonusSkills, (s) => (s === skill ? 1 : 0))
      ),
      percent(dm.m4.embermark_bonus_)
    )
  )
}

/** Embermark built up by an ability, or nothing if it doesn't deal DMG */
function abilityEmbermark(ability: string, params: SkillParam[]): NumNode[] {
  const dmgs = params
    .map((_, index) => hitDmg(hits, `${ability}_${index}`))
    // Skip hits without DMG, and Maim, which is counted on its own
    .filter(
      (dmg, index) =>
        params[index].DamagePercentage && dmg.tag.damageType1 !== 'maim'
    )
  if (!dmgs.length) return []
  const dmg = sum(...dmgs)

  if (!isIn(coreEmbermarkAbilities, ability))
    return [
      cmpGE(
        char.mindscape,
        2,
        embermark(embermarkUses[`m2_${ability}_uses`], dm.m2.embermark_, dmg)
      ),
    ]

  const skillEmbermark = embermark(
    embermarkUses[`${ability}_uses`],
    dm.core.embermark_skill_,
    dmg,
    // Only the first use after Gathering Blades gets the M4 bonus
    ability in m4BonusAbilities
      ? m4Bonus_(ability as keyof typeof m4BonusAbilities)
      : 0
  )
  if (ability !== m6EmbermarkAbility) return [skillEmbermark]
  // The M6 follow-up deals no DMG, and applies a share of this skill's Embermark again
  return [
    prod(
      skillEmbermark,
      sum(percent(1), cmpGE(char.mindscape, 6, percent(dm.m6.embermark_)))
    ),
  ]
}

/**
 * Embermark is "X% of the actual DMG dealt" by Sunbringer's skills and by the squad's Maim,
 * and Emberburst releases all of it as DMG.
 * It is modelled as the sum of the Embermark from a configurable number of uses of each skill,
 * plus the Maim DMG of the other squad members as a flat input.
 */
const emberburst = sum(
  ...allSkillKeys.flatMap((skill) =>
    Object.entries(dm[skill]).flatMap(([ability, params]) =>
      abilityEmbermark(ability, params)
    )
  ),
  embermark(
    maimInstances,
    dm.core.embermark_maim_,
    // Both Basic Attacks trigger the same Maim
    hitDmg(hits, 'BasicAttackThornbreak_4')
  ),
  prod(teammateMaimDmg, percent(dm.core.embermark_maim_), embermark_mult_)
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...hits,
  ...customDerivedDmg('core_emberburst', emberburst),

  // Buffs
  registerBuff(
    'core_initial_crit_',
    ownBuff.initial.crit_.add(
      prod(
        own.initial.crit_dmg_,
        percent(dm.core.initial_crit_ / dm.core.initial_crit_dmg_)
      )
    )
  ),
  registerBuff(
    'core_crit_',
    ownBuff.combat.crit_.add(
      eternalDay.ifOn(percent(subscript(char.core, dm.core.crit_)))
    )
  ),
  // The game ignores DEF in `OnHitOtherPre`, the step before `OnHitOther`. Both
  // only cover direct hits: Anomaly damage has `OnBuffDamageHitOtherPre` (#378).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Sunbringer_EnhanceControl.json#L1375-L1382
  registerBuff(
    'core_defIgn_',
    ownBuff.combat.direct_defIgn_.add(
      eternalDay.ifOn(percent(subscript(char.core, dm.core.defIgn_)))
    )
  ),
  registerBuff(
    'core_defensiveAssist_dazeInc_',
    ownBuff.combat.dazeInc_.addWithDmgType(
      'defensiveAssist',
      percent(dm.core.defensiveAssist_dazeInc_)
    )
  ),
  registerBuff(
    'core_assistFollowUp_gashBuildup_',
    core_assistFollowUp_gashBuildup_,
    undefined,
    false,
    false
  ),
  registerBuff(
    'core_assistFollowUp_dmg_',
    core_assistFollowUp_dmg_,
    undefined,
    false,
    false
  ),
  // "all Armorer Agents in the squad enter the All Wishes United state". The game
  // checks the specialty of each squad member, not only of Sunbringer:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1601.json#L2722
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Sunbringer_MathSkill.json#L249-L276
  registerBuff(
    'ability_laceration_dmg_',
    teamBuff.combat.laceration_dmg_.add(
      // Another squad member is Stun, Defense or Armorer (Sunbringer herself counts as 1 Armorer)
      cmpGE(
        sum(
          team.common.count.withSpecialty('stun'),
          team.common.count.withSpecialty('defense'),
          team.common.count.withSpecialty('armorer')
        ),
        2,
        allWishesUnited.ifOn(
          cmpEq(
            target.char.specialty,
            'armorer',
            percent(dm.ability.laceration_dmg_)
          )
        )
      )
    ),
    undefined,
    true
  ),
  registerBuff(
    'm1_gashBuildup_',
    ownBuff.combat.gashBuildup_.add(
      cmpGE(char.mindscape, 1, percent(dm.m1.gashBuildup_))
    )
  ),
  // Also ignores Fire RES in `OnHitOtherPre`:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Sunbringer_Talent_01.json#L81-L88
  registerBuff(
    'm1_fire_resIgn_',
    ownBuff.combat.direct_resIgn_.fire.add(
      cmpGE(char.mindscape, 1, percent(dm.m1.fire_resIgn_))
    )
  ),
  registerBuff(
    'm4_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 4, percent(dm.m4.common_dmg_))
    )
  ),
  // Also ignores DEF in `OnHitOtherPre`:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Sunbringer_Talent_04.json#L101-L108
  registerBuff(
    'm6_defIgn_',
    ownBuff.combat.direct_defIgn_.add(
      cmpGE(char.mindscape, 6, percent(dm.m6.defIgn_))
    )
  )
)
export default sheet
