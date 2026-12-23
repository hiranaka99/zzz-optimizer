import { crawlObject, layeredAssignment } from '@genshin-optimizer/common/util'
import {
  cmpEq,
  cmpGE,
  cmpGT,
  cmpNE,
  constant,
  dynTag,
  max,
  type NumNode,
  prod,
  type StrNode,
  subscript,
  sum,
  sumfrac,
  tag,
} from '@genshin-optimizer/pando/engine'
import type {
  AttributeAnomalyKey,
  CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  allAttributeAnomalyKeys,
  allSkillKeys,
  type SkillKey,
} from '@genshin-optimizer/zzz/consts'
import type {
  CharacterDatum,
  SkillHit,
  SkillParam,
} from '@genshin-optimizer/zzz/stats/character'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import {
  anomalyDmgAttribute,
  anomalyEffectMult,
  type ConsumedAnomaly,
  type DisorderAttribute,
  disorderBase,
  timedDisorderMult,
  untimedDisorderMult,
} from '../common/anomaly'
import { anomalyDamage } from '../common/dmg'
import { summonDmg } from '../common/summonDmg'
import {
  triggeredAnomaly,
  vortexAddition,
  vortexListing,
} from '../common/vortexAttribution'
import type { DamageType, DmgTag, FormulaArg, Stat } from '../util'
import {
  type allBoolConditionals,
  coreSkillStats,
  customAnomalyBuildup,
  customAnomalyDmg,
  customDaze,
  customDerivedDmg,
  customDmg,
  customHeal,
  customSharpDmg,
  customSheerDmg,
  customShield,
  damageTypes,
  hitDmgMult,
  hitDmgPart,
  listingItem,
  member0,
  member1,
  member2,
  namedEntries,
  own,
  ownBuff,
  percent,
  type Read,
  reader,
  registerBuff,
  type TagMapNodeEntries,
  type TagMapNodeEntry,
} from '../util'
import { remielleDirectDmg } from './remielleFlux'
import { catsGaze } from './sunnaCatsGaze'

type AbilityScalingType = SkillKey
type MappedStats = Record<AbilityScalingType, Record<string, SkillParam[]>>
type SkillOverides = Partial<
  Record<
    AbilityScalingType,
    Partial<Record<string, Record<number, TagMapNodeEntries[]>>>
  >
>

/**
 * Registers an Anomaly CRIT buff that covers Attribute Anomaly (including
 * Abloom) and Vortex DMG, but not Disorder. It is listed once with no damage
 * type, so the sheet shows its value.
 * @param stat The stat that takes the buff, e.g. `teamBuff.combat.anom_crit_`,
 * narrowed to an attribute if the buff has one
 */
export function anomalyCritBuff(
  name: string,
  stat: Read,
  value: NumNode
): TagMapNodeEntries {
  return [
    ...registerBuff(name, stat.add(value), undefined, undefined, false),
    ...namedEntries(
      name,
      ...(['anomaly', 'vortex'] as const).map((type) =>
        stat.addWithDmgType(type, value)
      )
    ),
  ]
}

/**
 * Lists a bonus that hit overrides already apply, so the sheet shows it
 * without applying it a second time.
 * @param unlock Mindscape that shows the bonus, if any
 */
export function listHitBonus(
  name: string,
  bonus: TagMapNodeEntry,
  unlock?: number
) {
  const visible = unlock
    ? cmpGE(own.char.mindscape, unlock, 'infer', '')
    : 'infer'
  return registerBuff(name, bonus, visible, false, false)
}

// The optimizer stores Stun on the agent being optimized, which may be
// a teammate of the agent applying the debuff.
export function enemyStunned(key: CharacterKey) {
  return max(
    ...[member0, member1, member2].map(
      (member) =>
        member.withTag({ sheet: 'enemy', qt: 'cond', q: 'isStunned', dst: key })
          .max
    )
  )
}

export function getBaseTag(data_gen: CharacterDatum): DmgTag {
  return { attribute: data_gen.attribute }
}

/** Gate both the listing and final hit, since flat DMG is added after Base DMG. */
export function enhancedAttackGate(
  condition?: ReturnType<typeof allBoolConditionals>[string]
) {
  const unlocked = cmpGE(own.char.potential, 1, 1)
  const active = condition?.ifOn(unlocked) ?? unlocked
  return [
    { cond: cmpGE(active, 1, 'infer', '') },
    ownBuff.formula.standardDmg.add(active),
  ] as const
}

/**
 * Lock a hit, Daze, shield or heal behind a Mindscape: below it, the formula is
 * unlisted and worth 0. Spread it in place of the base:
 * `customDmg('m6_dmg', dmgTag, ...mindscapeGate(6, base), hitBonus)`.
 *
 * The final hit is locked too, since flat DMG is added after Base DMG. Other
 * formulas have no flat bonus, so they need only the lock on their base.
 */
export function mindscapeGate(level: 1 | 2 | 3 | 4 | 5 | 6, base: NumNode) {
  const { mindscape } = own.char
  return [
    cmpGE(mindscape, level, base),
    { cond: cmpGE(mindscape, level, 'infer', '') },
    ownBuff.formula.standardDmg.add(cmpGE(mindscape, level, 1)),
  ] as const
}

/** A value that grows with a skill's level: `base + perLevel × level` */
export type LevelScaling = { base: number; perLevel: number }

/**
 * A `LevelScaling` value at `level`, a skill level such as `own.char.special`.
 * `unit` wraps both numbers, e.g. `percent`.
 */
export function atSkillLevel(
  level: NumNode,
  { base, perLevel }: LevelScaling,
  unit: (value: number) => number | NumNode = (value) => value
): NumNode {
  return sum(unit(base), prod(level, unit(perLevel)))
}

/**
 * A hit's DMG Multiplier, `Base + Growth × (<Skill> Level − 1)`, with each
 * part named so the damage tooltip can show where it comes from
 */
function skillDmgMult(
  base: NumNode,
  growth: NumNode,
  abilityScalingType: AbilityScalingType
): NumNode {
  return hitDmgMult(
    sum(
      hitDmgPart('base', base),
      prod(hitDmgPart('growth', growth), sum(own.char[abilityScalingType], -1))
    )
  )
}

const partFields = {
  dmg: ['DamagePercentage', 'DamagePercentageGrowth'],
  daze: ['StunRatio', 'StunRatioGrowth'],
} as const

/**
 * The share of a combined row's DMG or Daze Multiplier that one of its `parts`
 * supplies at the current skill level. Multiply a buff that covers only that
 * part by it, and pass the result as an `extra` of the row's hit:
 * `ownBuff.combat.dazeInc_.add(prod(bonus, partShare(row, 1, 'daze', 'special')))`.
 *
 * This equals adding up the parts one by one for a bonus the hit scales with
 * linearly, such as DMG Bonus, CRIT DMG or Daze.
 * @param part Index in `row.parts`, which follows the in-game expression
 */
export function partShare(
  row: SkillParam,
  part: number,
  stat: keyof typeof partFields,
  abilityScalingType: AbilityScalingType
): NumNode {
  // `parts` only splits the Lv. 1+ version
  if (row.potential0)
    throw new Error('Skill row has another version at Potential Lv. 0')
  const parts = row.parts ?? []
  if (!parts[part]) throw new Error(`Skill row has no part ${part}`)
  const [base, growth] = partFields[stat]
  const multipliers = parts.map((hit) =>
    sum(
      percent(hit[base]),
      prod(sum(own.char[abilityScalingType], -1), percent(hit[growth]))
    )
  )
  const rest = multipliers.filter((_, i) => i !== part)
  return sumfrac(multipliers[part], sum(...rest))
}

/**
 * Base values shared by fixed-attribute and converted skill hits. A row with
 * `potential0` values uses them until Potential Lv. 1.
 */
export function skillHitBases(
  skillParam: SkillParam,
  stat: Stat | Read,
  abilityScalingType: AbilityScalingType
) {
  const { potential0 } = skillParam
  const value = (
    field: keyof SkillHit,
    unit: (value: number) => NumNode = percent
  ) =>
    potential0
      ? cmpGE(
          own.char.potential,
          1,
          unit(skillParam[field]),
          unit(potential0[field])
        )
      : unit(skillParam[field])
  const dmgMulti = skillDmgMult(
    value('DamagePercentage'),
    value('DamagePercentageGrowth'),
    abilityScalingType
  )
  const dmgBase = prod(
    typeof stat === 'string' ? own.final[stat] : stat,
    sum(dmgMulti, own.final.addlMult_),
    cmpEq(own.dmg.mv_mult_, 0, percent(1), own.dmg.mv_mult_)
  )
  const dazeBase = sum(
    value('StunRatio'),
    prod(sum(own.char[abilityScalingType], -1), value('StunRatioGrowth'))
  )
  const anomBase = value('AttributeInfliction', (buildup) =>
    constant(buildup / 100)
  )
  return { dmgMulti, dmgBase, dazeBase, anomBase }
}

/**
 * Creates an array of TagMapNodeEntries representing a levelable ability's damage instance, daze and anomaly buildup, and registers their formulas
 * @param skillParam SkillParams object corresponding to the specific ability
 * @param name Name to register under
 * @param dmgTag Tag object containing damageType1, damageType2 and attribute. If not specified, attribute will be physical.
 * @param stat Final stat that the damage scales on, or a specific read such as `own.initial.atk`
 * @param abilityScalingType Ability level that the scaling depends on.
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`. `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this damage instance
 * @returns Array of TagMapNodeEntries representing the damage instance, daze and anomaly buildup
 */
export function dmgDazeAndAnom(
  skillParam: SkillParam,
  name: string,
  dmgTag: DmgTag,
  stat: Stat | Read,
  abilityScalingType: AbilityScalingType,
  arg: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries[] {
  if (!dmgTag.attribute) dmgTag.attribute = 'physical'
  if (!dmgTag.skillType1) dmgTag.skillType1 = `${abilityScalingType}Skill`
  const { dmgBase, dazeBase, anomBase } = skillHitBases(
    skillParam,
    stat,
    abilityScalingType
  )
  const dmg = arg.cond ? cmpNE(arg.cond, '', dmgBase) : dmgBase
  const daze = arg.cond ? cmpNE(arg.cond, '', dazeBase) : dazeBase
  const anom = arg.cond ? cmpNE(arg.cond, '', anomBase) : anomBase
  return [
    stat === 'sheerForce'
      ? customSheerDmg(name, dmgTag, dmg, arg)
      : stat === 'def'
        ? customSharpDmg(name, dmgTag, dmg, arg)
        : dmgTag.attribute === 'lumiflux'
          ? remielleDirectDmg(name, dmgTag, dmg)
          : customDmg(name, dmgTag, dmg, arg),
    customDaze(name, dmgTag, daze, arg),
    customAnomalyBuildup(name, dmgTag, anom, arg),
    // Apply buffs one time, since all of these custom instances will share a name
    extra.map(({ tag, value }) => ({ tag: { ...tag, name }, value })),
  ]
}

/**
 * Pass in result to registerAllDmgDazeAndAnom 3rd param to override the default dmg daze and anom calculations.
 * @param mappedStats Characters entire mappedStats object
 * @param skillType Which skill to override. Also determines the level read.
 * @param name Which ability from the skill to override
 * @param hitNumber Which hit from the ability to override
 * @param dmgTag Tag object containing damageType1, damageType2 and attribute. If not specified, attribute will be physical.
 * @param stat Final stat that the damage scales on, or a specific read such as `own.initial.atk`
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`. `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this damage instance
 * @returns Keyed object for use in registerAllDmgDazeAndAnom
 */
export function dmgDazeAndAnomOverride<
  Stats extends MappedStats,
  SkillName extends SkillKey,
  AbilityName extends keyof Stats[SkillName],
>(
  mappedStats: Stats,
  skillType: SkillName,
  name: AbilityName,
  hitNumber: number,
  dmgTag: DmgTag,
  stat: Stat | Read,
  arg: FormulaArg = {},
  ...extra: TagMapNodeEntries
) {
  return {
    [skillType]: {
      [name]: {
        [hitNumber]: dmgDazeAndAnom(
          mappedStats[skillType][name][hitNumber],
          `${name as string}_${hitNumber}`,
          dmgTag,
          stat,
          skillType,
          arg,
          ...extra
        ),
      },
    },
  }
}

/**
 * Lists a hit's `q` once under fixed tags, with a value that may read its whole
 * formula under other tags, or be another formula.
 * @param cond Hides the hit behind this check
 */
function listedUnderFixedTags(
  name: string,
  dmgTag: DmgTag,
  q: 'standardDmg' | 'dazeBuildup' | 'anomBuildup',
  base: NumNode,
  value: NumNode,
  cond?: FormulaArg['cond']
): TagMapNodeEntries {
  const target = reader
    .name(name)
    .withTag({ et: 'display', qt: 'formula', q, ...dmgTag })
  return [
    ownBuff.listing.formulas.add(listingItem(target, cond)),
    target.add(value),
    ownBuff.formula[`${q}Base` as const].name(name).add(base),
  ]
}

/**
 * Overrides a hit that scales with ATK and is listed under fixed tags, while
 * each listed value may read its whole formula under other tags.
 * @param read The listed value, given the formula it reads
 */
function fixedTagsOverride<
  Stats extends MappedStats,
  SkillName extends SkillKey,
  AbilityName extends keyof Stats[SkillName],
>(
  mappedStats: Stats,
  skillType: SkillName,
  ability: AbilityName,
  hitNumber: number,
  dmgTag: DmgTag,
  read: (formula: Read) => NumNode,
  extra: TagMapNodeEntries
) {
  const name = `${ability as string}_${hitNumber}`
  const hitTag: DmgTag = { skillType1: `${skillType}Skill`, ...dmgTag }
  const { dmgBase, dazeBase, anomBase } = skillHitBases(
    mappedStats[skillType][ability][hitNumber],
    'atk',
    skillType
  )
  const values = [
    ['standardDmg', dmgBase],
    ['dazeBuildup', dazeBase],
    ['anomBuildup', anomBase],
  ] as const
  return {
    [skillType]: {
      [ability]: {
        [hitNumber]: [
          ...values.map(([q, base]) =>
            listedUnderFixedTags(name, hitTag, q, base, read(own.formula[q]))
          ),
          extra.map(({ tag, value }) => ({ tag: { ...tag, name }, value })),
        ],
      },
    },
  }
}

/**
 * Like `dmgDazeAndAnomOverride`, for a hit that scales with ATK and gains a
 * second damage type or skill type under a condition, such as Potential Lv. 1.
 *
 * A listed hit has fixed tags, and saved targets need one listing per name. So
 * the hit is listed without the second type, and each listed value reads the
 * whole formula again with that type while the hit has it.
 * @param dmgTag The hit's tags whether or not it has the second type
 * @param gainedType The type gained, e.g. `{ damageType2: 'dash' }`
 * @param gained 1 while the hit has `gainedType`, else 0
 * @param extra Buffs that should only apply to this damage instance
 * @returns Keyed object for use in registerAllDmgDazeAndAnom
 */
export function gainedTypeOverride<
  Stats extends MappedStats,
  SkillName extends SkillKey,
  AbilityName extends keyof Stats[SkillName],
>(
  mappedStats: Stats,
  skillType: SkillName,
  ability: AbilityName,
  hitNumber: number,
  dmgTag: Omit<DmgTag, 'damageType2' | 'skillType2'>,
  gainedType: Pick<DmgTag, 'damageType2' | 'skillType2'>,
  gained: NumNode,
  ...extra: TagMapNodeEntries
) {
  return fixedTagsOverride(
    mappedStats,
    skillType,
    ability,
    hitNumber,
    dmgTag,
    (formula) => cmpGE(gained, 1, tag(formula, gainedType), formula),
    extra
  )
}

/**
 * Like `dmgDazeAndAnomOverride`, for a hit that scales with ATK and whose
 * attribute depends on the squad or a setting. It is listed without one.
 * @param attribute The attribute of the hit's DMG, Daze and Anomaly Buildup
 * @param extra Buffs that should only apply to this damage instance
 * @returns Keyed object for use in registerAllDmgDazeAndAnom
 */
export function dynamicAttributeOverride<
  Stats extends MappedStats,
  SkillName extends SkillKey,
  AbilityName extends keyof Stats[SkillName],
>(
  mappedStats: Stats,
  skillType: SkillName,
  ability: AbilityName,
  hitNumber: number,
  dmgTag: Omit<DmgTag, 'attribute'>,
  attribute: StrNode,
  ...extra: TagMapNodeEntries
) {
  return fixedTagsOverride(
    mappedStats,
    skillType,
    ability,
    hitNumber,
    dmgTag,
    (formula) => dynTag(formula, { attribute }),
    extra
  )
}

/**
 * Overrides the DMG of a hit that scales with ATK, and registers its Daze and
 * Anomaly Buildup as usual
 * @param dmgEntries Registers the DMG, from the hit's name, tags and bases
 * @returns Keyed object for use in registerAllDmgDazeAndAnom
 */
function standardDmgOverride<
  Stats extends MappedStats,
  SkillName extends SkillKey,
  AbilityName extends keyof Stats[SkillName],
>(
  mappedStats: Stats,
  skillType: SkillName,
  ability: AbilityName,
  hitNumber: number,
  dmgTag: DmgTag & Required<Pick<DmgTag, 'attribute'>>,
  dmgEntries: (
    name: string,
    hitTag: DmgTag,
    bases: ReturnType<typeof skillHitBases>
  ) => TagMapNodeEntries
) {
  const name = `${ability as string}_${hitNumber}`
  const hitTag: DmgTag = { skillType1: `${skillType}Skill`, ...dmgTag }
  const bases = skillHitBases(
    mappedStats[skillType][ability][hitNumber],
    'atk',
    skillType
  )
  return {
    [skillType]: {
      [ability]: {
        [hitNumber]: [
          dmgEntries(name, hitTag, bases),
          customDaze(name, hitTag, bases.dazeBase),
          customAnomalyBuildup(name, hitTag, bases.anomBase),
        ],
      },
    },
  }
}

/**
 * Like `dmgDazeAndAnomOverride`, for a hit that scales with ATK and deals part
 * of its DMG as another attribute, while its Daze and Anomaly Buildup stay
 * whole and keep the attribute of `dmgTag`.
 *
 * The DMG stays one listing, so saved targets keep working. It adds up the
 * whole formula read once per attribute, each at its share, so that attribute's
 * DMG Bonus and RES reach only that share. Flat DMG counts once in total, as on
 * every hit row, and is split the same way. Whether the game adds it to each
 * attribute's hit instead is unverified.
 * @param dmgTag The hit's tags, with the attribute that deals the rest
 * @param secondary The other attribute and its share of the hit's DMG, 0 to 1
 * @returns Keyed object for use in registerAllDmgDazeAndAnom
 */
export function splitAttributeOverride<
  Stats extends MappedStats,
  SkillName extends SkillKey,
  AbilityName extends keyof Stats[SkillName],
>(
  mappedStats: Stats,
  skillType: SkillName,
  ability: AbilityName,
  hitNumber: number,
  dmgTag: DmgTag & Required<Pick<DmgTag, 'attribute'>>,
  secondary: { attribute: NonNullable<DmgTag['attribute']>; share: number }
) {
  const shareOf = (attribute: DmgTag['attribute'], share: number) =>
    prod(percent(share), tag(own.formula.standardDmg, { attribute }))
  return standardDmgOverride(
    mappedStats,
    skillType,
    ability,
    hitNumber,
    dmgTag,
    (name, hitTag, { dmgBase }) =>
      listedUnderFixedTags(
        name,
        hitTag,
        'standardDmg',
        dmgBase,
        sum(
          shareOf(secondary.attribute, secondary.share),
          shareOf(dmgTag.attribute, 1 - secondary.share)
        )
      )
  )
}

/**
 * Registers a direct hit by a summon that has stats of its own. See `summonDmg`
 * for what the hit takes.
 * @param base Base DMG, from the stats that the summon has
 * @param critMult CRIT Multiplier of the summon, e.g. from `summonCritMult`
 * @param arg `{ cond: <node> }` to hide the hit behind a conditional check
 * @param extra Buffs that should only apply to this hit. Only those to the stats
 * that `base` and `critMult` read have an effect
 */
export function customSummonDmg(
  name: string,
  dmgTag: DmgTag,
  base: NumNode,
  critMult: NumNode,
  { cond }: Pick<FormulaArg, 'cond'> = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  return [
    ...listedUnderFixedTags(
      name,
      dmgTag,
      'standardDmg',
      base,
      summonDmg(critMult),
      cond
    ),
    ...extra.map(({ tag, value }) => ({ tag: { ...tag, name }, value })),
  ]
}

/**
 * Like `dmgDazeAndAnomOverride`, for a summon's hit that scales with ATK, see
 * `customSummonDmg`. Only its DMG is the summon's own: its Daze and Anomaly
 * Buildup still take the Agent's bonuses.
 * @returns Keyed object for use in registerAllDmgDazeAndAnom
 */
export function summonHitOverride<
  Stats extends MappedStats,
  SkillName extends SkillKey,
  AbilityName extends keyof Stats[SkillName],
>(
  mappedStats: Stats,
  skillType: SkillName,
  ability: AbilityName,
  hitNumber: number,
  dmgTag: DmgTag & Required<Pick<DmgTag, 'attribute'>>,
  critMult: NumNode,
  ...extra: TagMapNodeEntries
) {
  return standardDmgOverride(
    mappedStats,
    skillType,
    ability,
    hitNumber,
    dmgTag,
    (name, hitTag, { dmgMulti }) =>
      customSummonDmg(
        name,
        hitTag,
        prod(own.final.atk, dmgMulti),
        critMult,
        {},
        ...extra
      )
  )
}

/**
 * Registers all damage, daze and anomaly buildup instances for a character.
 * If you need to override the element, damage type, add some extra buffs, etc., pass in dmgDazeAndAnomOverride to 3rd+ param.
 * @param key Character key
 * @param mappedStats Characters entire mappedStats object
 * @param overrides dmgDazeAndAnomOverride(s)
 * @returns Array of TagMapNodeEntries representing all of the damage instance, daze and anomaly buildup
 */
export function registerAllDmgDazeAndAnom(
  key: CharacterKey,
  mappedStats: MappedStats,
  ...overrides: SkillOverides[]
): TagMapNodeEntries[] {
  const { attribute, specialty } = getCharacterMeta(key)
  const flatOverrides = overrides.reduce((combined, current) => {
    crawlObject(
      current,
      undefined,
      (o) => Array.isArray(o),
      (o, keys) => (combined = layeredAssignment(combined, keys, o))
    )
    return combined
  }, {})
  return (
    Object.entries(mappedStats)
      // Remove core, ability, and mindscape mapped stats
      .filter(([key]) => allSkillKeys.includes(key))
      .flatMap(([sKey, skill]) =>
        Object.entries(skill).flatMap(([abilityName, params]) =>
          params.flatMap(
            (param, index) =>
              flatOverrides[sKey]?.[abilityName]?.[index] ??
              dmgDazeAndAnom(
                param,
                `${abilityName}_${index}`,
                {
                  attribute,
                  damageType1: inferDamageType(key, abilityName),
                  skillType1: `${sKey}Skill`,
                },
                specialty === 'rupture'
                  ? 'sheerForce'
                  : specialty === 'armorer'
                    ? 'def'
                    : 'atk',
                sKey
              )
          )
        )
      )
  )
}

export function inferDamageType(
  key: CharacterKey,
  abilityName: string
): DamageType {
  const damageType = damageTypes.find((dt) =>
    abilityName.toLowerCase().startsWith(dt.toLowerCase())
  )
  if (!damageType) {
    if (key === 'AstraYao' && abilityName === 'Chord') return 'exSpecial'
    if (key === 'Banyue' && abilityName === 'DodgeImmovableMountain')
      return 'dodgeCounter'
    if (key === 'Cissia' && abilityName === 'CorrodeBone') return 'basic'
    if (key === 'Harumasa' && abilityName === 'ChasingThunder') return 'dash'
    if (key === 'Harumasa' && abilityName === 'ZanshinScatteredBlossoms')
      return 'ult'
    if (key === 'Lucy' && abilityName === 'GuardBoarsToArms') return 'basic'
    if (key === 'Lucy' && abilityName === 'GuardBoarsSpinningSwing')
      return 'basic'
    if (key === 'Phoenix' && abilityName === 'SoulSearchingBlaze') return 'ult'
    if (key === 'Remielle' && abilityName === 'AssistFlowerFeatherDance')
      return 'entrySkill'
    if (key === 'Roxy' && abilityName === 'EyeOfTheStorm') return 'exSpecial'
    if (key === 'Roxy' && abilityName === 'AssistMoreOvertime') return 'basic'
    if (key === 'Yanagi' && abilityName === 'StanceJougen') return 'basic'
    if (key === 'Yanagi' && abilityName === 'StanceKagen') return 'basic'
    if (key === 'Yidhari' && abilityName === 'FrostsCrushingWeight')
      return 'basic'
    // Four-piece Chaos Jazz's EX Special bonus raised Eye of the Storm's
    // direct hit but not either Cyclone's hits, so neither is EX. The regular
    // Special label follows Prydwen's and Mobalytics' Specials sections; the
    // per-hit tags are not in the game data.
    // https://github.com/hiranaka99/zzz-optimizer/issues/274#issuecomment-7890421022
    // https://www.prydwen.gg/zenless/characters/velina
    // https://mobalytics.gg/zzz/builds/velina-build-guide
    if (key === 'Velina' && abilityName === 'SweepingCyclone') return 'special'
    if (key === 'Velina' && abilityName === 'CondensedCyclone') return 'special'
    throw new Error(
      `Failed to infer damage type for key:${key} abilityName:${abilityName}. Please add an overide in zzz/formula/src/data/char/util.ts::inferDamageType`
    )
  }
  return damageType
}

/**
 * Creates an array of TagMapNodeEntries representing a levelable ability's shield instance, and registers their formulas
 * @param name Base name to be used as the key
 * @param stat Stat that the damage scales on
 * @param levelScalingMulti Array representing the multiplicative scaling at different levels of the ability
 * @param levelScalingFlat Array representing the flat scaling at different levels of the ability
 * @param abilityScalingType Ability level that the scaling depends on
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`. `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this shield instance
 * @returns Array of TagMapNodeEntries representing the shield instance
 */
export function shield(
  name: string,
  stat: Stat,
  levelScalingMulti: number[],
  levelScalingFlat: number[],
  abilityScalingType: AbilityScalingType,
  arg: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  const abilityLevel = own.char[abilityScalingType]
  const multi = percent(subscript(abilityLevel, levelScalingMulti))
  const flat = subscript(abilityLevel, levelScalingFlat)
  const base = sum(prod(own.final[stat], multi), flat)
  return customShield(name, base, arg, ...extra)
}

/**
 * Creates an array of TagMapNodeEntries representing a levelable ability's heal instance, and registers their formulas
 * @param name Base name to be used as the key
 * @param stat Stat that the damage scales on
 * @param levelScalingMulti Array representing the multiplicative scaling at different levels of the ability
 * @param levelScalingFlat Array representing the flat scaling at different levels of the ability
 * @param abilityScalingType Ability level that the scaling depends on
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`. `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this heal instance
 * @returns Array of TagMapNodeEntries representing the heal instance
 */
export function heal(
  name: string,
  stat: Stat,
  levelScalingMulti: number[],
  levelScalingFlat: number[] | undefined,
  abilityScalingType: AbilityScalingType,
  arg: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  const abilityLevel = own.char[abilityScalingType]
  const multi = percent(subscript(abilityLevel, levelScalingMulti))
  const flat = levelScalingFlat ? subscript(abilityLevel, levelScalingFlat) : 0
  const baseScaling = prod(own.final[stat], multi)
  const base = flat ? sum(baseScaling, flat) : baseScaling
  return customHeal(name, base, arg, ...extra)
}

export const anomalyMultipliers: Record<AttributeAnomalyKey, number> = {
  fire: 0.5,
  electric: 1.25,
  ether: 0.625,
  ice: 5,
  physical: 7.13,
  wind: 12.5,
}
// Genesis Flare deals one instance of Fire DMG where Burn (rows 2 and 12)
// ticks for 50%. Its rows 1002 and 1012 list DamagePercentage:5, and
// Player_ElementAbnormalBuff ties them to FireSunbringer. Kept out of
// `anomalyMultipliers`, which Abloom reads by attribute (#466).
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1601.json#L13
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/BuffTemplateTb.json#L595-L631
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/BuffTemplateTb.json#L743-L779
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/Player_ElementAbnormalBuff.json#L321-L352
const genesisFlareMultiplier = 5
const vortexMultipliers: Record<DisorderAttribute, number> = {
  fire: 9,
  electric: 6.5,
  ether: 6.5,
  ice: 13,
  physical: 8,
  frost: 0,
  wind: 0,
}
/** Names Disorder and Vortex targets. Genesis Flare's are listed as Fire's */
function targetAttribute(anomaly: ConsumedAnomaly): DisorderAttribute {
  return anomaly === 'genesisFlare' ? 'fire' : anomaly
}
/** The Vortex DMG Multiplier of the consumed Anomaly, plus Windbite's */
function vortexMult(anomaly: ConsumedAnomaly) {
  const windbite = hitDmgPart('windbite', vortexAddition)
  // Rows 1002 and 1012 above share Burn's 900% base (90000), but gain 0 per
  // half second left where Burn's rows gain 50% (5000).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/BuffTemplateTb.json#L40-L76
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/BuffTemplateTb.json#L336-L372
  if (anomaly === 'genesisFlare')
    return untimedDisorderMult(vortexMultipliers.fire, windbite)
  return timedDisorderMult(
    anomaly,
    vortexMultipliers[anomaly],
    windbite,
    'vortex'
  )
}

/** Base DMG of an Attribute Anomaly, e.g. Assault for Physical */
function anomalyBase(anomaly: AttributeAnomalyKey | 'genesisFlare'): NumNode {
  const { anom_mv_mult_ } = own.final
  return prod(
    hitDmgMult(
      anomaly === 'genesisFlare'
        ? genesisFlareMultiplier
        : anomalyMultipliers[anomaly]
    ),
    own.final.atk,
    cmpEq(anom_mv_mult_, 0, percent(1), anom_mv_mult_),
    anomalyEffectMult
  )
}

/**
 * A separate hit that deals a share of the original Attribute Anomaly DMG, with
 * its attribute and damage type. Bonuses to that attribute or damage type reach
 * both hits. Bonuses to the hit named `anomalyDmgInst` don't reach this one.
 * It scales with the stats of the Agent who lists it.
 * @param share The share of the original DMG, e.g. `percent(0.025)`
 * @param arg `{ cond: <node> }` to hide the hit behind a conditional check
 * @param extra Buffs that should only apply to this hit
 */
export function anomalyShareDmg(
  name: string,
  attribute: AttributeAnomalyKey,
  share: NumNode,
  arg: Pick<FormulaArg, 'cond'> = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  return customAnomalyDmg(
    name,
    { attribute, damageType1: 'anomaly' },
    prod(share, anomalyBase(attribute)),
    arg,
    ...extra
  )
}

/**
 * An `anomalyShareDmg` of an Anomaly that any squad member may have inflicted.
 * Its stats and modifiers are all `source`'s, as on the original. For a trigger
 * without `OverrideAttackerBySelf`, which would make its owner the attacker.
 * @param share The share of the original DMG, read from the Agent who lists it.
 * The hit is unlisted and deals nothing while this is 0
 * @param source Key of the Agent who inflicted the Anomaly, '' for none
 */
export function squadAnomalyShareDmg(
  name: string,
  attribute: AttributeAnomalyKey,
  share: NumNode,
  source: StrNode
): TagMapNodeEntries {
  // An Agent who left the squad no longer counts towards their attribute
  const active = cmpNE(
    source,
    '',
    cmpGE(dynTag(own.common.count[attribute], { src: source }), 1, share)
  )
  // Names the base, so the damage tooltip shows it as Base DMG
  const base = tag(anomalyBase(attribute), {
    et: 'own',
    qt: 'formula',
    q: 'anomalyDmgBase',
  })
  const original = dynTag(anomalyDamage(undefined, base), { src: source })
  return customDerivedDmg(name, cmpGT(active, 0, prod(share, original)), {
    cond: cmpGT(active, 0, 'infer', ''),
    dmgTag: { attribute, damageType1: 'anomaly' },
  })
}

function genericDamage({ specialty, attribute }: CharacterDatum) {
  const multiplier = hitDmgMult(1.5)
  if (specialty === 'armorer')
    return customSharpDmg(
      'sharpDmgInst',
      { attribute },
      prod(multiplier, own.final.def)
    )
  if (specialty === 'rupture')
    return customSheerDmg(
      'sheerDmgInst',
      { attribute, damageType1: 'sheer' },
      prod(multiplier, own.final.sheerForce)
    )
  const damage = attribute === 'lumiflux' ? remielleDirectDmg : customDmg
  return damage(
    'standardDmgInst',
    { attribute },
    prod(multiplier, own.final.atk)
  )
}

/**
 * Creates, registers, and returns TagMapNodeEntries for a character's:
 * - Base stats
 * - Core skill stat boosts
 * @param data_gen Character's entire `data` object from zzz-stats:allStats
 * @returns TagMapNodeEntries representing character stats/buffs
 */
export function entriesForChar(data_gen: CharacterDatum): TagMapNodeEntries {
  const { char } = own
  const { promotion, lvl, core } = char
  // The "add" only applies to currLvl - 1, since "base" is stat at lvl 1
  const readLvl = sum(constant(-1), lvl)
  // Convert {stat: value}[] to {stat: value[]}
  type CoreStatKey = keyof (typeof data_gen.coreStats)[number]
  const coreStats = data_gen.coreStats.reduce(
    (coreStatsArrs, currCoreStatMap) => {
      Object.entries(currCoreStatMap).forEach(([stat, value]) => {
        if (!coreStatsArrs[stat]) coreStatsArrs[stat] = [0] // add 0th core level
        coreStatsArrs[stat].push(value)
      })
      return coreStatsArrs
    },
    {} as Partial<Record<CoreStatKey, number[]>>
  )
  const anomaly = triggeredAnomaly(data_gen)

  const vortex = (consumed: ConsumedAnomaly) =>
    customAnomalyDmg(
      `vortexDmgInst_${targetAttribute(consumed)}`,
      {
        attribute: anomalyDmgAttribute(consumed),
        damageType1: 'vortex',
      },
      // Vortex settles the Anomaly without triggering Disorder (3.4
      // tooltips_gen.json). Its multiplier excludes timed Disorder buffs.
      prod(vortexMult(consumed), own.final.atk, anomalyEffectMult),
      { cond: vortexListing }
    )

  return [
    ownBuff.char.attribute.add(data_gen.attribute),
    ownBuff.char.specialty.add(data_gen.specialty),
    ownBuff.common.count.withSpecialty(data_gen.specialty).add(1),
    ownBuff.char.faction.add(data_gen.faction),
    ownBuff.common.count.withFaction(data_gen.faction).add(1),
    ownBuff.common.count[data_gen.attribute].add(1),
    // Base + promotion stats
    ...(['hp', 'atk', 'def'] as const).map((sk) => {
      const addPerPromo = data_gen.promotionStats.map((p) => p[sk])
      return ownBuff.base[sk].add(
        sum(
          data_gen.stats[`${sk}_base`],
          subscript(promotion, addPerPromo),
          prod(readLvl, data_gen.stats[`${sk}_growth`])
        )
      )
    }),
    // Other base stats
    ...(['anomMas', 'anomProf', 'impact', 'enerRegen'] as const).map((stat) =>
      ownBuff.base[stat].add(data_gen.stats[stat])
    ),
    // Core skill stat boost
    ...namedEntries(
      coreSkillStats,
      ...Object.entries(coreStats).map(([stat, values]) =>
        stat === 'hp_' || stat === 'atk_'
          ? ownBuff.initial[stat].add(subscript(core, values))
          : ownBuff.base[stat].add(subscript(core, values))
      )
    ),
    // Mindscape skill level boost
    ...allSkillKeys.map((sk) =>
      ownBuff.char[sk].add(
        cmpGE(char.mindscape, 5, 2 + 2, cmpGE(char.mindscape, 3, 2))
      )
    ),
    ...genericDamage(data_gen),
    ...catsGaze(data_gen),
    // Anomaly DMG
    ...(data_gen.attribute !== 'lumiflux'
      ? customAnomalyDmg(
          'anomalyDmgInst',
          {
            attribute: data_gen.attribute,
            damageType1: 'anomaly',
          },
          anomalyBase(anomaly === 'genesisFlare' ? anomaly : data_gen.attribute)
        )
      : []),
    // Disorder DMG
    ...(anomaly
      ? customAnomalyDmg(
          `disorderDmgInst_${targetAttribute(anomaly)}`,
          {
            attribute: data_gen.attribute,
            damageType1: 'disorder',
          },
          disorderBase(anomaly)
        )
      : []),
    // Vortex DMG
    ...(!anomaly
      ? []
      : anomaly === 'wind'
        ? [
            ...allAttributeAnomalyKeys.filter((attr) => attr !== 'wind'),
            'frost' as const,
          ].flatMap(vortex)
        : vortex(anomaly)),
    // Anomaly Buildup. Lumiflux DMG doesn't accumulate any (3.4):
    // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/TextMap/TextMap_ENTemplateTb.json#L123010
    ...(data_gen.attribute !== 'lumiflux'
      ? customAnomalyBuildup(
          'anomalyBuildupInst',
          { attribute: data_gen.attribute },
          percent(1)
        )
      : []),
    ...customDaze('dazeInst', { attribute: data_gen.attribute }, percent(1)),
    // Formula listings for stats
    ownBuff.listing.formulas.add(listingItem(own.final.hp)),
    ownBuff.listing.formulas.add(listingItem(own.final.atk)),
    ownBuff.listing.formulas.add(listingItem(own.final.def)),
    ownBuff.listing.formulas.add(listingItem(own.final.impact)),
    ownBuff.listing.formulas.add(listingItem(own.final.sheerForce)),
    ownBuff.listing.formulas.add(listingItem(own.final.crit_)),
    ownBuff.listing.formulas.add(listingItem(own.final.crit_dmg_)),
    ownBuff.listing.formulas.add(listingItem(own.final.laceration_dmg_)),
    ownBuff.listing.formulas.add(listingItem(own.final.pen_)),
    ownBuff.listing.formulas.add(listingItem(own.final.pen)),
    ownBuff.listing.formulas.add(listingItem(own.final.enerRegen)),
    ownBuff.listing.formulas.add(listingItem(own.final.anomProf)),
    ownBuff.listing.formulas.add(listingItem(own.final.anomMas)),
    ownBuff.listing.formulas.add(
      listingItem(own.final.dmg_[data_gen.attribute])
    ),
    // Only Armorers build up Gash
    ...(data_gen.specialty === 'armorer'
      ? [ownBuff.listing.formulas.add(listingItem(own.final.gashBuildup_))]
      : []),
  ]
}
