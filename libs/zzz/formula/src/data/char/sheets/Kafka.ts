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
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Kafka'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  type TagMapNodeEntries,
  team,
  teamBuff,
} from '../../util'
import { enemyDisorderDmg } from '../enemyDisorder'
import {
  atSkillLevel,
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Kafka'
const baseTag = getBaseTag(data_gen)

/**
 * Numbers that no generated stat carries. Each one exists only in the skill
 * description text (`char_Kafka_gen.json`) or as an unparsed `{CAL:…}` string
 * in `calcedParams` of `libs/zzz/stats/Data/Characters/Kafka.json`, which no
 * sheet reads. The source strings are quoted verbatim above each entry: search
 * for them after a data bump and re-check the numbers. Every other number on
 * this sheet is read from the data map.
 *
 * A share of Kafka's Anomaly Proficiency that grows with a skill level is a
 * `LevelScaling` pair, read with `atSkillLevel`.
 */
const textValues = {
  // EX Special Attack: Nocturne Hunt - Aria. Description text: "When the
  // attack hits an enemy not affected by an <ct color=#2EB6FF>Electric
  // Attribute Anomaly</ct>, Anomaly Buildup Rate is increased by 50%."
  aria_anomBuildup_: 0.5,
  // Basic Attack: Torture. Description text: "...it triggers 1 instance of
  // <tooltip ns=tooltips_gen baseKey18=1000050>Lightning Surge</tooltip>,
  // dealing DMG equal to 1% of the original <ct color=#FFFFFF>Disorder</ct>
  // DMG, plus additional DMG equal to
  // <ct color=#2BAD00>{CAL:110+AvatarSkillLevel(0)*10,1,2}%</ct> of Kafka's
  // Anomaly Proficiency."
  // calcedParams.basic.BasicAttackTorture: "{CAL:110+basicLevel*10,1,2}%"
  basic_lightningSurge: {
    disorder_: 0.01,
    anomProf_: { base: 1.1, perLevel: 0.1 },
  },
  // EX Special Attack: Nocturne Hunt - Recitative. Description text: "...it
  // triggers <tooltip ns=tooltips_gen baseKey18=1000050>Lightning
  // Surge</tooltip> once, dealing DMG equal to 15% of the original
  // <ct color=#FFFFFF>Disorder</ct> DMG, plus additional DMG equal to
  // <ct color=#2BAD00>{CAL:1040+AvatarSkillLevel(1)*80,1,2}%</ct> of Kafka's
  // Anomaly Proficiency."
  // calcedParams.special.EXSpecialAttackNocturneHuntRecitative:
  // "{CAL:1040+specialLevel*80,1,2}%"
  exSpecial_lightningSurge: {
    disorder_: 0.15,
    anomProf_: { base: 10.4, perLevel: 0.8 },
  },
  // Basic Attack: Discordant Echo. Description text: "...dealing DMG equal to
  // 25% of the original <ct color=#FFFFFF>Disorder</ct> DMG, plus additional
  // DMG equal to <ct color=#2BAD00>{CAL:14.2+AvatarSkillLevel(0)*1.15,100,2}%</ct>
  // of Kafka's Anomaly Proficiency."
  // calcedParams.basic.BasicAttackDiscordantEcho:
  // "{CAL:14.2+basicLevel*1.15,100,2}%"
  // Ultimate: Requiem for Yesterday, the same numbers at the Chain Attack
  // level. Description text: "This deals DMG equal to 25% of the original
  // <ct color=#FFFFFF>Disorder</ct> plus an additional
  // <ct color=#2BAD00>{CAL:14.2+AvatarSkillLevel(3)*1.15,100,2}%</ct> of
  // Kafka's Anomaly Proficiency."
  // calcedParams.chain.UltimateRequiemForYesterday:
  // "{CAL:14.2+chainLevel*1.15,100,2}%"
  polarityDisorder: {
    disorder_: 0.25,
    anomProf_: { base: 14.2, perLevel: 1.15 },
  },
} as const

const { no_electric_anomaly, hunters_overture, m6_after_ult } =
  allBoolConditionals(key)

const aria_anomBuildup_ = ownBuff.combat.anomBuildup_.add(
  no_electric_anomaly.ifOn(percent(textValues.aria_anomBuildup_))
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
/**
 * M6: EX Special Attack: Nocturne Hunt - Recitative's hits build up more Anomaly
 * while any of the 6 half-cost uses that her Ultimate grants remain. The bonus
 * is on Recitative's (Katana) hits only. Aria's uses are taken to spend them too:
 * the text counts "the next 6 uses of EX Special Attack: Nocturne Hunt", and the
 * counter drops on each `Kafka_ExSpecial_ConsumeSP`, whose sender isn't in the
 * dump. The DEF ignore above doesn't need the Ultimate.
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1651.json#L1823
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Kafka_Talent_04.json#L126-L177
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Kafka_Talent_04.json#L277-L373
 */
const m6_recitative_anomBuildup_ = ownBuff.combat.anomBuildup_.add(
  cmpGE(
    char.mindscape,
    6,
    m6_after_ult.ifOn(percent(dm.m6.recitative_anomBuildup_))
  )
)

/** A round and the Final Round of an EX Special Attack: Nocturne Hunt variant, with `extra` buffs on them only */
function exSpecialHits(
  name:
    | 'EXSpecialAttackNocturneHuntAria'
    | 'EXSpecialAttackNocturneHuntRecitative',
  ...extra: TagMapNodeEntries
) {
  return [0, 1].map((i) =>
    dmgDazeAndAnomOverride(
      dm,
      'special',
      name,
      i,
      { ...baseTag, damageType1: 'exSpecial' },
      'atk',
      undefined,
      ...extra
    )
  )
}

/**
 * One of her Disorder hits (Lightning Surge, Polarity Disorder): `disorder_` of
 * the Disorder of the Anomaly on the enemy (`enemyDisorderDmg`), plus
 * `anomProf_` of her Anomaly Proficiency as flat anomaly DMG on this hit only,
 * so anomaly base DMG bonuses don't scale it. Bounces are not modelled.
 *
 * Her Core Passive triggers on any Disorder, with no attribute filter, and
 * Lightning Surge records the Disorder that happened and replays it:
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Kafka_UniqueSkill.json#L335-L378
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Kafka_Chain_Lightning_ForEnemy_Normal_04.json#L295-L300
 * Polarity Disorder uses the Attribute Anomaly the target has: in-game tooltip
 * 3000008, `libs/zzz/dm-localization/assets/locales/en/tooltips_gen.json`
 *
 * Her Polarity Disorders use the original Disorder of whoever built the Anomaly:
 * "The Disorder effect is calculated based on the original Anomaly"
 * (tooltips_gen.json 3000003). This is inferred from Yanagi's Polarity Disorder,
 * which followed Velina's ATK in 3.4 captures. Both of Kafka's set the same
 * attack properties as hers (`Actor_DisorderByAttackProperty`,
 * `Actor_DisorderDamageRatio`), and add the share of Kafka's own Anomaly
 * Proficiency (`property(ElementMystery_Battle)`). The builder's stored
 * multipliers (AP, DMG Bonus, DEF, level) scale that share too, as Velina's did
 * for Yanagi's. Not confirmed on a capture of Kafka's own.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Kafka_ExSpecial_Disorder.json#L253-L425
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/YanagiAbility/Yanagi_Exsp.json#L124-L165
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/YanagiAbility/Yanagi_Exsp.json#L392-L424
 * https://github.com/hiranaka99/zzz-optimizer/issues/276#issuecomment-7871838914
 *
 * Her Lightning Surges still use Kafka's stats, whoever built the Anomaly. Whose
 * they use in game is unverified.
 */
function disorderHit(
  name: string,
  kind: 'lightningSurge' | 'polarityDisorder',
  disorder_: number | NumNode,
  {
    anomProf_,
    mindscape = 0,
    extra = [],
  }: {
    /** Share of her Anomaly Proficiency added as flat DMG */
    anomProf_?: NumNode
    /** The Mindscape it needs: zero and hidden below it */
    mindscape?: number
    /** Other buffs that only apply to this hit */
    extra?: TagMapNodeEntries
  } = {}
) {
  const gate = (node: NumNode) =>
    mindscape ? cmpGE(char.mindscape, mindscape, node) : node
  return enemyDisorderDmg(
    name,
    gate(percent(disorder_)),
    {
      ...(mindscape
        ? { cond: cmpGE(char.mindscape, mindscape, 'infer', '') }
        : {}),
      fromBuilder: kind === 'polarityDisorder',
    },
    ...(anomProf_
      ? [
          ownBuff.combat.anom_flat_dmg.add(
            gate(prod(percent(anomProf_), own.final.anomProf))
          ),
        ]
      : []),
    ...(kind === 'lightningSurge' ? [m1_lightningSurge_resIgn_] : []),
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
    ...exSpecialHits('EXSpecialAttackNocturneHuntAria', aria_anomBuildup_),
    ...exSpecialHits(
      'EXSpecialAttackNocturneHuntRecitative',
      m6_recitative_defIgn_,
      m6_recitative_anomBuildup_
    )
  ),
  ...disorderHit(
    'core_lightningSurge_dmg',
    'lightningSurge',
    dm.core.lightningSurge_disorder_,
    {
      anomProf_: subscript(char.core, dm.core.lightningSurge_anomProf_),
    }
  ),
  ...disorderHit(
    'basic_lightningSurge_dmg',
    'lightningSurge',
    textValues.basic_lightningSurge.disorder_,
    {
      anomProf_: atSkillLevel(
        char.basic,
        textValues.basic_lightningSurge.anomProf_
      ),
    }
  ),
  ...disorderHit(
    'exSpecial_lightningSurge_dmg',
    'lightningSurge',
    textValues.exSpecial_lightningSurge.disorder_,
    {
      anomProf_: atSkillLevel(
        char.special,
        textValues.exSpecial_lightningSurge.anomProf_
      ),
      extra: [m6_recitative_defIgn_],
    }
  ),
  ...disorderHit(
    'basic_polarityDisorder_dmg',
    'polarityDisorder',
    textValues.polarityDisorder.disorder_,
    {
      anomProf_: atSkillLevel(
        char.basic,
        textValues.polarityDisorder.anomProf_
      ),
    }
  ),
  ...disorderHit(
    'ult_polarityDisorder_dmg',
    'polarityDisorder',
    textValues.polarityDisorder.disorder_,
    {
      anomProf_: atSkillLevel(
        char.chain,
        textValues.polarityDisorder.anomProf_
      ),
    }
  ),
  ...disorderHit(
    'm4_lightningSurge_dmg',
    'lightningSurge',
    dm.m4.lightningSurge_disorder_,
    {
      mindscape: 4,
    }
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
      cmpGE(
        char.mindscape,
        2,
        hunters_overture.ifOn(percent(dm.m2.common_dmg_))
      )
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
