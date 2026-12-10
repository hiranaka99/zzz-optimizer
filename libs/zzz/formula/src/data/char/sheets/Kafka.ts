import {
  cmpGE,
  max,
  min,
  type NumNode,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import { disorderBase } from '../../common/anomaly'
import {
  allBoolConditionals,
  customAnomalyDmg,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  type TagMapNodeEntries,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Kafka'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

/**
 * Numbers that only exist in skill description text (or in `{CAL:…}` expressions, which the
 * stats generator keeps as formula strings in `calcedParams`), so no data map holds them.
 * Source: HakushinData 3.4 `character/1651.json` skill descriptions (also in
 * `char_Kafka_gen.json`). Re-check them against the 3.4 text after a data bump. Every other
 * number on this sheet is read from the data map.
 */
const kitText = {
  // EX Special Attack: Nocturne Hunt - Aria: "When the attack hits an enemy not affected by
  // an Electric Attribute Anomaly, Anomaly Buildup Rate is increased by 50%."
  aria_anomBuildup_: 0.5,
  // Basic Attack: Torture: "...1% of the original Disorder DMG, plus additional
  // DMG equal to {CAL:110+AvatarSkillLevel(0)*10,1,2}% of Kafka's Anomaly Proficiency."
  basic_lightningSurge: {
    disorder_: 0.01,
    anomProf_: 1.1,
    anomProf_perLvl_: 0.1,
  },
  // EX Special Attack: Nocturne Hunt - Recitative: "...15% of the original
  // Disorder DMG, plus additional DMG equal to
  // {CAL:1040+AvatarSkillLevel(1)*80,1,2}% of Kafka's Anomaly Proficiency."
  exSpecial_lightningSurge: {
    disorder_: 0.15,
    anomProf_: 10.4,
    anomProf_perLvl_: 0.8,
  },
  // Basic Attack: Discordant Echo: "...Polarity Disorder, dealing DMG equal to
  // 25% of the original Disorder DMG, plus additional DMG equal to
  // {CAL:14.2+AvatarSkillLevel(0)*1.15,100,2}% of Kafka's Anomaly Proficiency."
  // Ultimate: Requiem for Yesterday: same, with AvatarSkillLevel(3) (Chain Attack).
  polarityDisorder: {
    disorder_: 0.25,
    anomProf_: 14.2,
    anomProf_perLvl_: 1.15,
  },
} as const

const { no_electric_anomaly, hunters_overture } = allBoolConditionals(key)

const aria_anomBuildup_ = ownBuff.combat.anomBuildup_.add(
  no_electric_anomaly.ifOn(percent(kitText.aria_anomBuildup_))
)

const { char } = own

/** M1: her Lightning Surges (not her Polarity Disorders) ignore All-Attribute RES */
const m1_lightningSurge_resIgn_ = ownBuff.combat.resIgn_.add(
  cmpGE(char.mindscape, 1, percent(dm.m1.lightningSurge_resIgn_))
)

/** M6: EX Special Attack: Nocturne Hunt - Recitative's hits and Lightning Surge ignore DEF */
const m6_recitative_defIgn_ = ownBuff.combat.defIgn_.add(
  cmpGE(char.mindscape, 6, percent(dm.m6.recitative_defIgn_))
)
/** M6: EX Special Attack: Nocturne Hunt - Recitative's hits build up more Anomaly */
const m6_recitative_anomBuildup_ = ownBuff.combat.anomBuildup_.add(
  cmpGE(char.mindscape, 6, percent(dm.m6.recitative_anomBuildup_))
)

/** `anomProf_ + anomProf_perLvl_ × level`, for the skill's level */
function byLevel(
  level: NumNode,
  {
    anomProf_,
    anomProf_perLvl_,
  }: { anomProf_: number; anomProf_perLvl_: number }
) {
  return sum(anomProf_, prod(level, anomProf_perLvl_))
}

/**
 * One of her Disorder hits (Lightning Surge, Polarity Disorder): `disorder_` of
 * her own Electric Disorder, plus `anomProf_` of her Anomaly Proficiency as
 * flat anomaly DMG on this hit only, so anomaly base DMG bonuses don't scale it.
 * Counts as Electric Disorder DMG. Bounces are not modelled.
 * @param mindscape The Mindscape it needs: zero and hidden below it
 * @param extra Buffs that only apply to this hit
 */
function disorderHit(
  name: string,
  disorder_: number | NumNode,
  anomProf_?: NumNode,
  mindscape = 0,
  ...extra: TagMapNodeEntries
) {
  const gate = (node: NumNode) =>
    mindscape ? cmpGE(char.mindscape, mindscape, node) : node
  return customAnomalyDmg(
    name,
    { attribute: 'electric', damageType1: 'disorder' },
    gate(prod(percent(disorder_), disorderBase('electric'))),
    mindscape ? { cond: cmpGE(char.mindscape, mindscape, 'infer', '') } : {},
    ...(anomProf_
      ? [
          ownBuff.combat.anom_flat_dmg.add(
            gate(prod(percent(anomProf_), own.final.anomProf))
          ),
        ]
      : []),
    ...extra
  )
}

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Per-hit buffs
    ...[0, 1].map((i) =>
      dmgDazeAndAnomOverride(
        dm,
        'special',
        'EXSpecialAttackNocturneHuntAria',
        i,
        { ...baseTag, damageType1: 'exSpecial' },
        'atk',
        undefined,
        aria_anomBuildup_
      )
    ),
    ...[0, 1].map((i) =>
      dmgDazeAndAnomOverride(
        dm,
        'special',
        'EXSpecialAttackNocturneHuntRecitative',
        i,
        { ...baseTag, damageType1: 'exSpecial' },
        'atk',
        undefined,
        m6_recitative_defIgn_,
        m6_recitative_anomBuildup_
      )
    )
  ),
  ...disorderHit(
    'core_lightningSurge_dmg',
    dm.core.lightningSurge_disorder_,
    subscript(char.core, dm.core.lightningSurge_anomProf_),
    0,
    m1_lightningSurge_resIgn_
  ),
  ...disorderHit(
    'basic_lightningSurge_dmg',
    kitText.basic_lightningSurge.disorder_,
    byLevel(char.basic, kitText.basic_lightningSurge),
    0,
    m1_lightningSurge_resIgn_
  ),
  ...disorderHit(
    'exSpecial_lightningSurge_dmg',
    kitText.exSpecial_lightningSurge.disorder_,
    byLevel(char.special, kitText.exSpecial_lightningSurge),
    0,
    m1_lightningSurge_resIgn_,
    m6_recitative_defIgn_
  ),
  ...disorderHit(
    'basic_polarityDisorder_dmg',
    kitText.polarityDisorder.disorder_,
    byLevel(char.basic, kitText.polarityDisorder)
  ),
  ...disorderHit(
    'ult_polarityDisorder_dmg',
    kitText.polarityDisorder.disorder_,
    byLevel(char.chain, kitText.polarityDisorder)
  ),
  ...disorderHit(
    'm4_lightningSurge_dmg',
    dm.m4.lightningSurge_disorder_,
    undefined,
    4,
    m1_lightningSurge_resIgn_
  ),

  // Core Passive
  registerBuff(
    'core_anomProf',
    ownBuff.combat.anomProf.add(subscript(char.core, dm.core.anomProf))
  ),
  registerBuff(
    'core_disorder_special_stun_mult_',
    teamBuff.combat.special_stun_mult_.addWithDmgType(
      'disorder',
      percent(subscript(char.core, dm.core.disorder_stun_mult_))
    )
  ),

  // Buffs
  registerBuff(
    'ability_anomMas',
    ownBuff.combat.anomMas.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('anomaly'),
          team.common.count.withSpecialty('support')
        ),
        2,
        min(
          dm.ability.max_anomMas,
          prod(
            max(0, sum(own.initial.enerRegen, -dm.ability.initial_enerRegen)),
            dm.ability.anomMas,
            percent(1 / dm.ability.enerRegenStep)
          )
        )
      )
    )
  ),
  registerBuff(
    'aria_anomBuildup_',
    aria_anomBuildup_,
    undefined,
    undefined,
    false
  ),

  // Mindscapes
  registerBuff(
    'm1_disorder_buff_',
    teamBuff.combat.buff_.addWithDmgType(
      'disorder',
      cmpGE(char.mindscape, 1, percent(dm.m1.disorder_dmg_))
    )
  ),
  registerBuff(
    'm1_lightningSurge_resIgn_',
    m1_lightningSurge_resIgn_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm2_anomProf',
    ownBuff.combat.anomProf.add(
      cmpGE(char.mindscape, 2, hunters_overture.ifOn(dm.m2.anomProf))
    )
  ),
  registerBuff(
    'm2_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 2, hunters_overture.ifOn(percent(dm.m2.dmg_)))
    )
  ),
  registerBuff(
    'm6_recitative_defIgn_',
    m6_recitative_defIgn_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'm6_recitative_anomBuildup_',
    m6_recitative_anomBuildup_,
    undefined,
    undefined,
    false
  )
)
export default sheet
