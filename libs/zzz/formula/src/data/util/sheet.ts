import { tag } from '@genshin-optimizer/game-opt/engine'
import type { AnyNode, NumNode, StrNode } from '@genshin-optimizer/pando/engine'
import type { PandoStatKey } from '@genshin-optimizer/zzz/consts'
import { isHitDmgQ } from '../../formulaMeta'
import type { Read, Tag } from '.'
import {
  ownBuff,
  reader,
  type TagMapNodeEntries,
  type TagMapNodeEntry,
  teamBuff,
} from '.'
import type { Attribute, Sheet } from './listing'

export type FormulaArg = {
  team?: boolean // true if applies to every member, and false (default) if applies only to self
  cond?: string | StrNode
}

export type DmgTag = Partial<
  Pick<
    Tag,
    'damageType1' | 'damageType2' | 'attribute' | 'skillType1' | 'skillType2'
  >
>

/** `FormulaArg` that can also tag the formula with an attribute and damage types */
export type TaggedFormulaArg = FormulaArg & { dmgTag?: DmgTag }

/** Entry types that register on `teamBuff.listing` when `team` is omitted. */
const TEAM_LISTING_ENTRY_TYPES = new Set<Tag['et']>([
  'teamBuff',
  'notOwnBuff',
  'enemy',
  'enemyDeBuff',
])

/** UI listing placement (not calc targeting). Explicit `team` overrides inference. */
function resolveTeamBuffListing(
  entry: TagMapNodeEntry,
  team?: boolean
): boolean {
  return team ?? TEAM_LISTING_ENTRY_TYPES.has(entry.tag.et)
}

function getBuffListingRoot(useTeamListing: boolean) {
  return useTeamListing ? teamBuff : ownBuff
}

function getDisplayNamedReader(entry: TagMapNodeEntry, name: string) {
  // Cannot use `sheet: null`; namedReader is also used as a `Tag` in `listingItem`.
  const { sheet: _sheet, ...tag } = entry.tag
  return reader.withTag({ ...tag, et: 'display', name })
}

export function register(
  sheet: Sheet,
  ...data: (TagMapNodeEntry | TagMapNodeEntries)[]
): TagMapNodeEntries {
  const internal = ({ tag, value }: TagMapNodeEntry) => {
    // Sheet-specific `enemy` stats adds to `enemyDeBuff` instead
    if (tag.et === 'enemy') tag = { ...tag, et: 'enemyDeBuff' }
    return { tag: { ...tag, sheet }, value }
  }
  return data.flatMap((data) =>
    Array.isArray(data) ? data.map(internal) : internal(data)
  )
}

/**
 * Registers a buff so it shows up in the `buff` listings.
 * Used for static buffs.
 * Example usage: `register(... , ...registerBuff('ba3_atk_', own.initial.atk_.add(dm.ba3.atk_)))`
 * @param name Unqiue name of buff
 * @param entries Buff/Buffs to register
 * @param cond Hide this buff behind this check
 * @param team Add to team buff listings if true, own buff listings if false, or infer from entry `et` if omitted
 * @param includeOriginalEntry Set to false for buffs that are applied as additional entries into specific moves, so this buff won't get added to the character's stats
 * @returns Listing components to register the buff + the buff itself so it can be passed to `register`.
 */
export function registerBuff(
  name: string,
  entries: TagMapNodeEntry | TagMapNodeEntry[],
  cond: string | StrNode = 'infer',
  team?: boolean,
  includeOriginalEntry = true
): TagMapNodeEntries {
  if (!Array.isArray(entries)) entries = [entries]
  return entries.flatMap((entry) => {
    const namedReader = getDisplayNamedReader(entry, name)
    const buffListing = getBuffListingRoot(resolveTeamBuffListing(entry, team))
      .listing.buffs
    return [
      buffListing.add(listingItem(namedReader, cond)),
      namedReader.toEntry(entry.value),
      ...(includeOriginalEntry ? [entry] : []),
    ]
  })
}

/** `namedEntries` name of the stats that Core Skill levels give every Agent */
export const coreSkillStats = 'coreSkillStats'

/** The entries that `namedEntries` was given, by their value */
const named = new WeakMap<AnyNode, { tag: Tag; name: string }[]>()

/**
 * Tells the damage tooltip which buff these entries are. Only needed if the buff
 * is listed another way than it applies, e.g. listed once with
 * `includeOriginalEntry` off, and applied per damage type or to certain hits.
 * It changes no value.
 * @param name Name the buff has in `registerBuff`. One that isn't listed is
 * named after its place, e.g. `core_...`
 * @param entries The entries to pass to `register`, which are returned as is
 */
export function namedEntries(
  name: string,
  ...entries: (TagMapNodeEntry | TagMapNodeEntries)[]
): TagMapNodeEntries {
  return entries.flat().map((entry) => {
    const value = entry.value as AnyNode
    named.set(value, [...(named.get(value) ?? []), { tag: entry.tag, name }])
    return entry
  })
}

/** The name that `namedEntries` gave to an entry that is now on a sheet. */
export function givenName(tag: Tag, value: AnyNode): string | undefined {
  // The hit that an entry is for can be added to it after it was named.
  const name = named
    .get(value)
    ?.find((entry) => isSameTag(entry.tag, tag, ['sheet', 'name']))?.name
  // `registerEquipment` wraps the value in a tag.
  return name ?? (value.op === 'tag' ? givenName(tag, value.x[0]) : undefined)
}

/** Whether two tags are the same, apart from the `ignored` categories. */
export function isSameTag(a: Tag, b: Tag, ignored: readonly string[]) {
  return Object.keys({ ...a, ...b }).every(
    (key) => ignored.includes(key) || a[key] === b[key]
  )
}

/**
 * Registers a buff so it shows up in the `buff` and `formula` listings.
 * Used for scaling buffs that are optimize-able.
 * Example usage: `register(... , ...registerBuff('ba3_atk_', own.initial.atk_.add(prod(dm.ba3.atk_, own.total.atk))))`
 * @param name Unqiue name of buff
 * @param entry Buff to register
 * @param cond Hide this buff behind this check
 * @param team Add to team buff listings if true, own buff listings if false, or infer from entry `et` if omitted
 * @returns Listing components to register the buff + the buff itself so it can be passed to `register`.
 */
export function registerBuffFormula(
  name: string,
  entry: TagMapNodeEntry,
  cond: string | StrNode = 'infer',
  team?: boolean
): TagMapNodeEntries {
  const namedReader = getDisplayNamedReader(entry, name)
  const listingRoot = getBuffListingRoot(resolveTeamBuffListing(entry, team))
  return [
    listingRoot.listing.buffs.add(listingItem(namedReader, cond)),
    listingRoot.listing.formulas.add(listingItem(namedReader, cond)),
    namedReader.toEntry(entry.value),
    entry,
  ]
}

function registerFormula(
  name: string,
  team: boolean | undefined,
  q:
    | 'standardDmg'
    | 'sheerDmg'
    | 'sharpDmg'
    | 'heal'
    | 'shield'
    | 'anomalyDmg'
    | 'dazeBuildup'
    | 'anomBuildup'
    | 'derivedDmg',
  cond: string | StrNode,
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  reader.name(name) // register name:<name>
  const listing = (team ? teamBuff : ownBuff).listing.formulas
  return [
    listing.add(
      listingItem(reader.withTag({ name, et: 'own', qt: 'formula', q }), cond)
    ),
    ...extra.map(({ tag, value }) => ({ tag: { ...tag, name }, value })),
  ]
}

export function listingItem(t: Read, cond?: string | StrNode) {
  return tag(cond ?? t.ex ?? 'infer', t.tag)
}

/**
 * Creates an array of TagMapNodeEntries representing a damage instance split by their multipliers, and registers their formulas
 * @param name Base name to be used as the key
 * @param dmgTag Tag object containing damageType1, damageType2 and attribute
 * @param base Node representing the full damage value
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`, and also show the formula in teammates' listing.
 *
 * `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this damage instance
 * @returns Array of TagMapNodeEntries representing the damage instance
 */
export function customDmg(
  name: string,
  dmgTag: DmgTag,
  base: NumNode,
  { team, cond = 'infer' }: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  return registerFormula(
    name,
    team,
    'standardDmg',
    tag(cond, dmgTag),
    ownBuff.formula.standardDmgBase.add(base),
    ...extra
  )
}

/**
 * Creates an array of TagMapNodeEntries representing a sheer damage instance split by their multipliers, and registers their formulas
 * @param name Base name to be used as the key
 * @param dmgTag Tag object containing damageType1, damageType2 and attribute
 * @param base Node representing the full sheer damage value
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`, and also show the formula in teammates' listing.
 *
 * `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this sheer damage instance
 * @returns Array of TagMapNodeEntries representing the sheer damage instance
 */
export function customSheerDmg(
  name: string,
  dmgTag: DmgTag,
  base: NumNode,
  { team, cond = 'infer' }: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  return registerFormula(
    name,
    team,
    'sheerDmg',
    tag(cond, dmgTag),
    ownBuff.formula.sheerDmgBase.add(base),
    ...extra
  )
}

/**
 * Creates an array of TagMapNodeEntries representing a sharp damage instance split by their multipliers, and registers their formulas
 * @param name Base name to be used as the key
 * @param dmgTag Tag object containing damageType1, damageType2 and attribute
 * @param base Node representing the full sharp damage value
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`, and also show the formula in teammates' listing.
 *
 * `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this sharp damage instance
 * @returns Array of TagMapNodeEntries representing the sharp damage instance
 */
export function customSharpDmg(
  name: string,
  dmgTag: DmgTag,
  base: NumNode,
  { team, cond = 'infer' }: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  return registerFormula(
    name,
    team,
    'sharpDmg',
    tag(cond, dmgTag),
    ownBuff.formula.sharpDmgBase.add(base),
    ...extra
  )
}

/** Clears the damage tags of the reading formula, so only the hit's own tags apply to it */
const noDmgTag: Required<DmgTag> = {
  attribute: null,
  damageType1: null,
  damageType2: null,
  skillType1: null,
  skillType2: null,
}

/**
 * Reads the final ("actual") damage of a hit that is registered in `entries`, for use in another formula on the same sheet.
 * Used for mechanics that deal "damage equal to X% of the damage of other hits". See `customDerivedDmg`.
 *
 * The read is built from the hit's formula listing, so it is the same value as the hit's own formula,
 * including its attribute, damage types and the buffs that only apply to that hit.
 * @param entries Entries containing the hit's registration, e.g., the result of `registerAllDmgDazeAndAnom` or `customDmg`
 * @param name Name the hit is registered under, e.g., `BasicAttackXXX_0`
 * @returns Node representing the final damage of the hit
 */
export function hitDmg(
  entries: (TagMapNodeEntry | TagMapNodeEntries)[],
  name: string
): Read {
  for (const { tag, value } of entries.flat()) {
    if (tag.qt !== 'listing' || tag.q !== 'formulas' || value.op !== 'tag')
      continue
    const hitTag = value.tag as Tag
    if (hitTag.name === name && isHitDmgQ(hitTag.q))
      return reader.withTag({ ...noDmgTag, ...hitTag })
  }
  throw new Error(`No damage formula is registered under the name ${name}`)
}

/**
 * Creates TagMapNodeEntries representing a damage instance that is derived from the final damage of other hits, and registers the formula.
 * Unlike the other damage formulas, `base` is used as is: no DMG%, CRIT, DEF, RES, etc. multipliers are applied to it.
 * @param name Base name to be used as the key
 * @param base Node representing the damage value, built from other hits' damage with `hitDmg`
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`, and also show the formula in teammates' listing.
 *
 * `{ cond: <node> }` to hide these instances behind a conditional check.
 *
 * `{ dmgTag: <tag> }` to tag the instance with an attribute and damage types. Reads inside `base`
 * (e.g. `own.dmg.buff_mult_`) then pick up the buffs for that tag. Still no multiplier is applied by itself.
 *
 * There is no `extra` buffs parameter: no multiplier is applied, so a buff could not affect this instance.
 * Buff the hits that `base` is built from instead.
 * @returns TagMapNodeEntries representing the derived damage instance
 */
export function customDerivedDmg(
  name: string,
  base: NumNode,
  { team, cond = 'infer', dmgTag = {} }: TaggedFormulaArg = {}
): TagMapNodeEntries {
  return registerFormula(
    name,
    team,
    'derivedDmg',
    tag(cond, dmgTag),
    ownBuff.formula.derivedDmgBase.add(base)
  )
}

/**
 * Creates TagMapNodeEntries representing a shield instance, and registers the formula
 * @param name Base name to be used as the key
 * @param base Node representing the shield value
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`, and also show the formula in teammates' listing.
 *
 * `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this damage instance
 * @returns TagMapNodeEntries representing the shield instance
 */
export function customShield(
  name: string,
  base: NumNode,
  { team, cond = 'infer' }: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  return registerFormula(
    name,
    team,
    'shield',
    cond,
    ownBuff.formula.shieldBase.add(base),
    ...extra
  )
}

/**
 * Creates TagMapNodeEntries representing a heal instance, and registers the formula
 * @param name Base name to be used as the key
 * @param base Node representing the heal value
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`, and also show the formula in teammates' listing.
 *
 * `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this damage instance
 * @returns TagMapNodeEntries representing the heal instance
 */
export function customHeal(
  name: string,
  base: NumNode,
  { team, cond = 'infer' }: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  return registerFormula(
    name,
    team,
    'heal',
    cond,
    ownBuff.formula.healBase.add(base),
    ...extra
  )
}

/**
 * Creates TagMapNodeEntries representing a break DMG instance, and registers the formula
 * @param name Base name to be used as the key
 * @param dmgTag Tag object containing damageType1, damageType2 and attribute
 * @param base Node representing the break DMG value
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`, and also show the formula in teammates' listing.
 *
 * `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this damage instance
 * @returns TagMapNodeEntries representing the heal instance
 */
export function customAnomalyDmg(
  name: string,
  dmgTag: DmgTag,
  base: NumNode | number,
  { team, cond = 'infer' }: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  return registerFormula(
    name,
    team,
    'anomalyDmg',
    tag(cond, dmgTag),
    ownBuff.formula.anomalyDmgBase.add(base),
    ...extra
  )
}

/**
 * Creates TagMapNodeEntries representing a daze instance, and registers the formula
 * @param name Base name to be used as the key
 * @param base Node representing the daze value
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`, and also show the formula in teammates' listing.
 *
 * `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this damage instance
 * @returns TagMapNodeEntries representing the daze instance
 */
export function customDaze(
  name: string,
  dmgTag: DmgTag,
  base: NumNode,
  { team, cond = 'infer' }: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  return registerFormula(
    name,
    team,
    'dazeBuildup',
    tag(cond, dmgTag),
    ownBuff.formula.dazeBuildupBase.add(base),
    ...extra
  )
}

/**
 * Creates TagMapNodeEntries representing an anomaly buildup instance, and registers the formula
 * @param name Base name to be used as the key
 * @param base Node representing the anomaly buildup value
 * @param arg `{ team: true }` to use `teamBuff` instead of `ownBuff`, and also show the formula in teammates' listing.
 *
 * `{ cond: <node> }` to hide these instances behind a conditional check.
 * @param extra Buffs that should only apply to this damage instance
 * @returns TagMapNodeEntries representing the anomaly buildup instance
 */
export function customAnomalyBuildup(
  name: string,
  dmgTag: DmgTag,
  base: NumNode,
  { team, cond = 'infer' }: FormulaArg = {},
  ...extra: TagMapNodeEntries
): TagMapNodeEntries {
  return registerFormula(
    name,
    team,
    'anomBuildup',
    tag(cond, dmgTag),
    ownBuff.formula.anomBuildupBase.add(base),
    ...extra
  )
}

export function getStatFromStatKey(
  buff: typeof ownBuff.initial,
  statKey: PandoStatKey
) {
  switch (statKey) {
    case 'fire_dmg_':
    case 'electric_dmg_':
    case 'ice_dmg_':
    case 'physical_dmg_':
    case 'ether_dmg_':
    case 'wind_dmg_':
      // substring will fetch 'physical' from 'physical_dmg_', for example
      return buff.dmg_[statKey.substring(0, statKey.indexOf('_')) as Attribute]
    case 'dmg_':
      return buff.common_dmg_
    default:
      return buff[statKey]
  }
}
