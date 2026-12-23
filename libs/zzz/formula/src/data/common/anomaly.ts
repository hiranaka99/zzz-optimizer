import {
  cmpEq,
  cmpGE,
  lookup,
  type NumNode,
  prod,
  type StrNode,
  subscript,
  sum,
  tagVal,
} from '@genshin-optimizer/pando/engine'
import type {
  AttributeAnomalyKey,
  CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import {
  allBoolConditionals,
  allListConditionals,
  allNumConditionals,
  allStatics,
  hitDmgMult,
  hitDmgPart,
  namedEntries,
  own,
  ownBuff,
  percent,
  type Read,
  register,
  registerBuff,
  type TagMapNodeEntries,
  target,
  team,
  teamBuff,
} from '../util'
import {
  anomTimePassed,
  disorderRemaining,
  type OfBuilder,
  ownStats,
  vortexRemaining,
  vortexTiming,
} from './vortexTiming'

export { anomTimePassed }

// Named Anomalies such as Assault and Corruption exclude Vortex, which
// accepts generic Anomaly DMG bonuses through its secondary damage type.
export const primaryAnomaly = { damageType1: 'anomaly' } as const

const { frostbite, windswept } = allBoolConditionals('anomaly')

// Windswept belongs to the enemy. Any squad member can set it, and older
// frames can have it enabled on several members at once.
const { windswept: memberWindswept } = allStatics('anomaly')
export const squadWindswept = memberWindswept.withTag({
  et: 'team',
  src: null,
  dst: null,
}).max
export const ifWindswept = (bonus: NumNode) => cmpGE(squadWindswept, 1, bonus)

/**
 * The attribute whose first hit on the Windswept enemy triggered
 * Contamination. Unset is None. HakushinData noun.json 3000010 and TextMap
 * LevelDescText304 both list exactly these five attributes:
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/TextMap/TextMap_ENTemplateTb.json#L159854
 * Neither lists Wind or Lumiflux. That Lumiflux can't Contaminate is inferred
 * from the lists; no source says so.
 */
export const contaminatedAttributes = [
  'fire',
  'ice',
  'electric',
  'physical',
  'ether',
] as const
const { contaminatedAttribute } = allListConditionals('anomaly', [
  ...contaminatedAttributes,
])
// Like Windswept, Contamination belongs to the enemy and is read squad-wide.
const { contaminatedAttribute: memberContaminated } = allStatics('anomaly')
const squadContaminated = subscript(
  memberContaminated.withTag({ et: 'team', src: null, dst: null }).max,
  ['none', ...contaminatedAttributes]
)

/** `bonus` if `attribute` is Wind or the Contaminated attribute, else 0 */
function ifWindOrContaminated(attribute: StrNode, bonus: NumNode): NumNode {
  return cmpEq(
    attribute,
    'wind',
    bonus,
    cmpEq(attribute, squadContaminated, bonus)
  )
}

/**
 * A named bonus on hits that deal Wind DMG or DMG of the Contaminated
 * attribute, applied per hit. Frost hits deal Ice DMG.
 *
 * It reads the hit's `attribute:` tag, so a read without one (a listing or
 * the stats panel) gets 0. A display-only copy keeps the name and tag for
 * listings and saved targets. It shows the bonus to members whose own
 * attribute is Wind or the Contaminated one. It ignores hits that deal another
 * attribute than their owner's.
 * @param buff The stat that takes the bonus, e.g. `ownBuff.combat.crit_dmg_`
 * @param ifActive Gives its argument only while the effect is active. It is
 * checked before the attribute, so that listings always find its setting
 * @param isTeamBuff Whether `buff` is a team buff; the display copy then reads the
 * recipient's attribute
 */
export function registerWindOrContaminatedBuff(
  name: string,
  buff: Read,
  ifActive: (bonus: NumNode) => NumNode,
  bonus: NumNode,
  isTeamBuff = false
): TagMapNodeEntries {
  const recipient = (isTeamBuff ? target : own).char.attribute
  return [
    ...namedEntries(
      name,
      buff.add(ifActive(ifWindOrContaminated(tagVal('attribute'), bonus)))
    ),
    ...registerBuff(
      name,
      buff.add(ifActive(ifWindOrContaminated(recipient, bonus))),
      undefined,
      isTeamBuff,
      false
    ),
  ]
}

/**
 * A `registerWindOrContaminatedBuff` that also needs Windswept: "While in the
 * Windswept state, the direct Wind DMG they receive is increased"
 * (HakushinData noun.json 3000011, TextMap LevelDescText304), and with
 * Contamination "the direct Wind DMG and direct DMG of the Attribute that
 * triggered Contamination received by the enemy are both increased"
 * (noun.json 3000010). Use it only on direct DMG bonuses.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/TextMap/TextMap_ENTemplateTb.json#L159854
 */
export function registerWindsweptBoostedBuff(
  name: string,
  buff: Read,
  bonus: NumNode,
  isTeamBuff = false
): TagMapNodeEntries {
  return registerWindOrContaminatedBuff(
    name,
    buff,
    ifWindswept,
    bonus,
    isTeamBuff
  )
}

// 3.4 tooltips_gen.json:87–93,136–137,385–399. Refringe stays with the
// original Anomaly for Disorder, the active one for Abloom and the non-Wind
// one settled by Vortex. Read it on the contributor before adding flat DMG
// (e.g. Yanagi's separate AP term, char_Yanagi_gen.json:95,124).
// https://zzz.gachabase.net/guides/1/covenant-of-dayat-remielle-dan-guide (Refringe)
const effectMult = (ofBuilder: OfBuilder) =>
  sum(percent(1), ofBuilder(own.final.anomEffect_))
export const anomalyEffectMult = effectMult(ownStats)

// Windswept's direct DMG bonus, the Tempest Coefficient of Velina's Wind
// trigger. 3.4 captures (#283) measured ×1.10 on Velina's direct Wind hits
// and on Miyabi's direct Ice hits under Ice Contamination:
// https://github.com/hiranaka99/zzz-optimizer/issues/283#issuecomment-7868348865
// https://github.com/hiranaka99/zzz-optimizer/issues/283#issuecomment-7868145776
// It multiplies the DMG Taken Multiplier instead of adding to it, so it sits
// in the Direct DMG Multiplier (`direct_dmg_mult_` in dmg.ts):
// https://github.com/hiranaka99/zzz-optimizer/issues/283#issuecomment-7868427157
// Roxy's and Severian's triggers are unmeasured; their shared 10% is
// provisional.
const windsweptDirectDmg = percent(0.1)

// Use the damage attribute for stored Anomalies (including Miyabi's Ice).
export function anomalySources(members: readonly CharacterKey[]) {
  return members.flatMap((key) => {
    const { id, attribute } = getCharacterMeta(key)
    return attribute === 'lumiflux' ? [] : [{ key, id: Number(id), attribute }]
  })
}

/** An Attribute Anomaly, with Miyabi's Frost apart from Freeze */
export type DisorderAttribute = AttributeAnomalyKey | 'frost'

/** An Anomaly that Disorder or Vortex consumes, with Genesis Flare apart from Burn */
export type ConsumedAnomaly = DisorderAttribute | 'genesisFlare'

/** The attribute of an anomaly's DMG: Frost deals Ice DMG, Genesis Flare Fire */
export function anomalyDmgAttribute(
  anomaly: ConsumedAnomaly
): AttributeAnomalyKey {
  if (anomaly === 'genesisFlare') return 'fire'
  return anomaly === 'frost' ? 'ice' : anomaly
}

/** Disorder multiplier gained per second of the anomaly left */
export const disorderTimeMultipliers: Record<DisorderAttribute, number> = {
  fire: 1, // 2 * 0.5
  electric: 1.25,
  ether: 1.25, // 2 * 0.625
  ice: 0.075,
  physical: 0.075,
  frost: 0.75,
  wind: 0, // Only for Polarity Disorder
}

// ZZZ 3.4 (CNPRODWin3.4.0, rev 21230404), including Frost_FrostFire_System:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/BuffTemplateTb.json
// https://upload-os-bbs.hoyolab.com/upload/2026/06/16/306023932/bdb5237a85e11276d30e601dcc5f420f_2862057778100771986.png
/**
 * Both reactions use the consumed Anomaly's clock, never Windswept's, and count
 * the same duration extensions. Only Vortex reads Windswept-first order.
 */
export function timedDisorderMult(
  attribute: DisorderAttribute,
  base: number,
  additional: NumNode,
  type: 'disorder' | 'vortex',
  ofBuilder?: OfBuilder
): NumNode {
  const duration = attribute === 'frost' ? 20 : 10
  const remaining = hitDmgPart(
    'remainingTime',
    type === 'vortex'
      ? vortexRemaining(attribute, duration)
      : disorderRemaining(attribute, duration, undefined, ofBuilder)
  )
  const rate = hitDmgPart('perSecond', disorderTimeMultipliers[attribute])
  return hitDmgMult(
    sum(
      hitDmgPart('base', base),
      additional,
      type === 'vortex' ? prod(rate, remaining) : prod(remaining, rate)
    )
  )
}

/** `timedDisorderMult` of an Anomaly whose remaining time adds nothing */
export function untimedDisorderMult(base: number, additional: NumNode) {
  return cmpEq(
    additional,
    0,
    hitDmgMult(base),
    hitDmgMult(sum(hitDmgPart('base', base), additional))
  )
}

function disorderMult(anomaly: ConsumedAnomaly, ofBuilder: OfBuilder) {
  const bonus = (attribute: AttributeAnomalyKey) =>
    own.final.addl_disorder_.with('attribute', attribute)
  // 3.4: Sunbringer's Genesis Flare (FireSunbringer, 1002/1012) shares
  // Burn's 450% Disorder base but gains nothing from remaining time.
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1601.json#L2-L14
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/JsonBytes/NewAbility/AvatarAbility/Player_ElementAbnormalBuff.json#L321-L352
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/BuffTemplateTb.json#L596-L631
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/FileCfg/BuffTemplateTb.json#L744-L779
  const additional = bonus(anomalyDmgAttribute(anomaly))
  if (anomaly === 'genesisFlare') return untimedDisorderMult(4.5, additional)
  if (anomaly === 'wind') return untimedDisorderMult(1, additional)
  return timedDisorderMult(
    anomaly,
    anomaly === 'frost' ? 6 : 4.5,
    additional,
    'disorder',
    ofBuilder
  )
}

/**
 * Base DMG for Disorder and hits that deal a share of the original Disorder.
 * The consumed anomaly determines the multiplier and which bonuses apply.
 * @param ofBuilder Whose Anomaly it is. The elapsed time and the bonuses to the
 * multiplier stay with the Agent dealing the hit, because the Disorder happens
 * when they trigger it.
 */
export function disorderBase(
  anomaly: ConsumedAnomaly,
  ofBuilder: OfBuilder = ownStats
): NumNode {
  return prod(
    disorderMult(anomaly, ofBuilder),
    ofBuilder(own.final.atk),
    effectMult(ofBuilder)
  )
}

/** The choices for the Attribute Anomaly on the enemy */
export const enemyAnomalies = [
  'fire',
  'electric',
  'ether',
  'physical',
  'ice',
  'frost',
  'wind',
  'genesisFlare',
] as const satisfies readonly ConsumedAnomaly[]
/** What the unset choice stands for, older teams included */
export const defaultEnemyAnomaly = 'electric' satisfies ConsumedAnomaly
const { enemyAnomaly } = allListConditionals('anomaly', [...enemyAnomalies])
// Like Contamination, it belongs to the enemy and is read squad-wide.
const { enemyAnomaly: memberEnemyAnomaly } = allStatics('anomaly')
export const squadEnemyAnomaly = subscript(
  memberEnemyAnomaly.withTag({ et: 'team', src: null, dst: null }).max,
  [defaultEnemyAnomaly, ...enemyAnomalies]
)

// The game ID of the member who built it, 0 to let `anomalyBuilder.ts` pick.
// Persist game IDs rather than squad positions, which change on a swap.
const { enemyAnomalyBuilder } = allNumConditionals('anomaly', true, 0)
const { enemyAnomalyBuilder: memberEnemyAnomalyBuilder } = allStatics('anomaly')
export const squadEnemyAnomalyBuilder = memberEnemyAnomalyBuilder.withTag({
  et: 'team',
  src: null,
  dst: null,
}).max

function byEnemyAnomaly<T>(value: (anomaly: ConsumedAnomaly) => T) {
  return Object.fromEntries(
    enemyAnomalies.map((anomaly) => [anomaly, value(anomaly)])
  )
}

/** The attribute of the DMG that the Anomaly on the enemy deals */
export const enemyAnomalyDmgAttribute: StrNode = lookup(
  squadEnemyAnomaly,
  byEnemyAnomaly(anomalyDmgAttribute),
  ''
)

/** `disorderBase` of the Anomaly on the enemy */
export function enemyDisorderBase(ofBuilder?: OfBuilder): NumNode {
  return lookup(
    squadEnemyAnomaly,
    byEnemyAnomaly((anomaly) => disorderBase(anomaly, ofBuilder))
  )
}

export default register(
  'anomaly',
  vortexTiming,
  memberWindswept.add(windswept.ifOn(1)),
  memberContaminated.add(contaminatedAttribute.value),
  memberEnemyAnomaly.add(enemyAnomaly.value),
  memberEnemyAnomalyBuilder.add(enemyAnomalyBuilder),
  registerBuff(
    'frostbite_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      cmpGE(team.common.count.ice, 1, frostbite.ifOn(percent(0.1)))
    )
  ),
  registerWindsweptBoostedBuff(
    'windswept_direct_dmg_',
    ownBuff.combat.direct_dmg_,
    cmpGE(team.common.count.wind, 1, windsweptDirectDmg)
  )
)
