import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  cmpEq,
  cmpGT,
  dynTag,
  lookup,
  type NumNode,
  prod,
  type StrNode,
  tag,
} from '@genshin-optimizer/pando/engine'
import {
  type AttributeAnomalyKey,
  allAttributeAnomalyKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import type { Calculator } from '../../calculator'
import { type FormulaRef, parseCombinedAbloomTarget } from '../../persistence'
import { anomalyEffectMult } from '../common/anomaly'
import { anomalyDamage } from '../common/dmg'
import {
  hitDmgMult,
  type Member,
  namedEntries,
  own,
  reader,
  registerBuff,
  type Stat,
  squadBuff,
  type TagMapNodeEntries,
  teamBuff,
} from '../util'
import { anomalyMultipliers } from './util'

type AbloomShares = Partial<Record<AttributeAnomalyKey, NumNode>>

type AbloomBonus = {
  /** The name `listAbloom` shows it under, for the damage tooltip */
  name: string
  value: NumNode
}

export type AbloomSource = {
  /** Unique name the hit is listed and saved under, e.g. `basicAbloomDmg` */
  name: string
  /** The Agent whose trigger deals the hit. The values below are theirs */
  owner: CharacterKey
  /**
   * Above 0 while the trigger is active: its setting, and any Mindscape or
   * Potential level it needs
   */
  active: NumNode
  /**
   * Bonuses of this hit alone, by combat stat. Bonuses that cover all Abloom
   * belong in ordinary buffs instead
   */
  bonuses?: Partial<Record<Stat, AbloomBonus>>
} & (
  | {
      /** Replaces the Anomaly's own multiplier, whatever the attribute */
      multiplier: NumNode
    }
  | {
      /**
       * Share of the original Anomaly. The hit isn't listed for an attribute
       * left out
       */
      shares: AbloomShares
    }
)

/**
 * The one place that decides whose bonuses apply when an Abloom hit lands.
 * The member whose Anomaly was triggered supplies everything: the stats the
 * Anomaly stored, and the modifiers of the hit itself. The source's owner only
 * adds the source's `bonuses`. #406 may take the hit's modifiers from `_owner`
 * instead, as Velina's Wind Abloom does with `anomalyDamage(owner, base)`.
 */
function abloomDamage(_owner: CharacterKey, base: NumNode) {
  return anomalyDamage(undefined, base)
}

/**
 * Declares one Abloom trigger as its own hit. A teammate can trigger Abloom
 * from any squad member's Anomaly, so every member whose attribute the source
 * covers lists the hit, with their own stats (see `abloomSourceTeamData`).
 * Pass the result to the owner's `register`.
 */
export function abloomSource(source: AbloomSource): TagMapNodeEntries {
  const { name, owner, bonuses = {} } = source
  // The entries are read by every member. Settings, Mindscapes and skill
  // levels are always the owner's.
  const ofOwner = (value: NumNode) => tag(value, { src: owner })
  // A saved team can still name an Agent deleted from the roster. Their
  // settings remain, but they have no level or stats, so nothing triggers.
  const active = ofOwner(cmpEq(own.char.key, owner, source.active))
  const covered =
    'shares' in source
      ? allAttributeAnomalyKeys.filter((key) => source.shares[key])
      : allAttributeAnomalyKeys
  const multiplier =
    'shares' in source
      ? lookup(
          own.char.attribute,
          objKeyMap(
            covered,
            (attribute): NumNode =>
              prod(
                anomalyMultipliers[attribute],
                ofOwner(source.shares[attribute]!)
              )
          ),
          0
        )
      : ofOwner(source.multiplier)

  const hit = reader.name(name).withTag({
    et: 'display',
    qt: 'formula',
    q: 'anomalyDmg',
  })
  const damage = abloomDamage(
    owner,
    // Names the product, so the damage tooltip shows it as Base DMG
    tag(prod(hitDmgMult(multiplier), own.final.atk, anomalyEffectMult), {
      et: 'own',
      qt: 'formula',
      q: 'anomalyDmgBase',
    })
  )
  return [
    ...covered.map((attribute) =>
      squadBuff.listing.formulas.add(
        tag(
          cmpGT(
            active,
            0,
            cmpEq(own.char.attribute, attribute, 'infer', ''),
            ''
          ),
          {
            ...hit.tag,
            attribute,
            damageType1: 'anomaly',
            damageType2: 'abloom',
          }
        )
      )
    ),
    // A saved target doesn't keep the attribute, so resolve it here
    hit.add(
      cmpGT(active, 0, dynTag(damage, { attribute: own.char.attribute }))
    ),
    ...Object.entries(bonuses).flatMap(([stat, bonus]) =>
      namedEntries(
        bonus.name,
        squadBuff.combat[stat as Stat].name(name).add(ofOwner(bonus.value))
      )
    ),
  ]
}

/**
 * Lists a value the Abloom hits already use, without applying it again
 * @param cond Hides the value while it is ''
 */
export function listAbloom(
  name: string,
  stat: 'anom_mv_mult_' | 'anom_crit_dmg_' | 'defIgn_' | 'resIgn_',
  value: NumNode,
  attribute?: AttributeAnomalyKey,
  cond?: StrNode
): TagMapNodeEntries {
  const buff = teamBuff.combat[stat]
  return registerBuff(
    name,
    (attribute ? buff[attribute] : buff).addWithDmgType('abloom', value),
    cond,
    undefined,
    false
  )
}

/** Lists each of a source's `shares` as `<prefix>_<attribute>_anom_mv_mult_` */
export function listAbloomShares(
  prefix: string,
  shares: AbloomShares,
  ifActive: (share: NumNode) => NumNode,
  cond?: StrNode
): TagMapNodeEntries {
  return Object.entries(shares).flatMap(([attribute, share]) =>
    listAbloom(
      `${prefix}_${attribute}_anom_mv_mult_`,
      'anom_mv_mult_',
      ifActive(share),
      attribute as AttributeAnomalyKey,
      cond
    )
  )
}

/** Applies the `squadBuff` entries of each member's Abloom sources squad-wide */
export function abloomSourceTeamData(
  members: readonly Member[]
): TagMapNodeEntries {
  const agg = reader.withTag({ sheet: 'agg', et: 'own' })
  return members.flatMap((sheet) => {
    const source = reader.withTag({ sheet, et: 'squad' })
    return [
      agg.withTag({ qt: 'listing', q: 'formulas' }).reread(source),
      // Only Abloom hits have these bonuses. Spare every other stat the lookup
      agg.withTag({ qt: 'combat', damageType2: 'abloom' }).reread(source),
    ]
  })
}

/**
 * Agents whose Abloom gained its Wind share (#405) after the combined hit was
 * split (#382). That hit never held their Wind Abloom.
 */
const windAddedAfterSplit: ReadonlySet<CharacterKey> = new Set<CharacterKey>([
  'Vivian',
  'Burnice',
  'Grace',
])

/**
 * Moves a target saved on the old combined Abloom hit to the one active source
 * that covers the main Agent's attribute, leaving out the Wind shares of
 * `windAddedAfterSplit`. With several or none there is no equivalent, so the
 * target is missing. Other targets are returned as they are.
 * @param calc The squad's calculator, with the saved settings
 * @param members The squad, main Agent first
 */
export function moveCombinedAbloomTarget(
  ref: FormulaRef | undefined,
  calc: Calculator,
  members: readonly CharacterKey[]
): FormulaRef | undefined {
  const key = members[0]
  if (!parseCombinedAbloomTarget(ref, key)) return ref
  const view = calc.withTag({ src: key, dst: key })
  // Only sources use `squadBuff`, so Velina's and Aria's own Ablooms don't count
  const [source, another] = members.flatMap((sheet) =>
    view
      .listFormulas(squadBuff.listing.formulas.sheet(sheet))
      .filter(
        ({ tag }) =>
          !(tag.attribute === 'wind' && windAddedAfterSplit.has(sheet))
      )
      .map(({ tag }) => ({ sheet, name: tag.name!, dim: tag.q! }))
  )
  return another ? undefined : source
}
