import { tag } from '@genshin-optimizer/game-opt/engine'
import type { AnyNode, NumNode, StrNode } from '@genshin-optimizer/pando/engine'
import type { PandoStatKey } from '@genshin-optimizer/zzz/consts'
import { type AbilityDim, type DmgQ, isHitDmgQ } from '../../formulaMeta'
import type { Read, Tag } from '.'
import {
  ownBuff,
  reader,
  type TagMapNodeEntries,
  type TagMapNodeEntry,
  teamBuff,
} from '.'
import type { Attribute, DamageType, Sheet } from './listing'

export type FormulaArg = {
  cond?: string | StrNode
}

export type DmgTag = Partial<
  Pick<
    Tag,
    'damageType1' | 'damageType2' | 'attribute' | 'skillType1' | 'skillType2'
  >
>

/** Entry types that register on `teamBuff.listing` when `team` is omitted. */
const TEAM_LISTING_ENTRY_TYPES = new Set<Tag['et']>([
  'teamBuff',
  'notOwnBuff',
  'enemy',
  'enemyDeBuff',
])

function listedBuff(
  name: string,
  entry: TagMapNodeEntry,
  cond: string | StrNode,
  team = TEAM_LISTING_ENTRY_TYPES.has(entry.tag.et)
) {
  // Omit the sheet so the display read inherits it from the listing.
  const { sheet: _sheet, ...tag } = entry.tag
  const display = reader.withTag({ ...tag, et: 'display', name })
  return {
    listing: (team ? teamBuff : ownBuff).listing,
    item: listingItem(display, cond),
    value: display.toEntry(entry.value),
  }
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
 * List a buff on its owner or team. An explicit `team` overrides the listing
 * inferred from the entry type without changing who receives the buff.
 * Set `includeOriginalEntry` to false for buffs applied separately to specific hits.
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
    const { listing, item, value } = listedBuff(name, entry, cond, team)
    return [
      listing.buffs.add(item),
      value,
      ...(includeOriginalEntry ? [entry] : []),
    ]
  })
}

/** List one value and attribute the applied hit bonuses to it in tooltips. */
export function registerHitBuff(
  name: string,
  display: TagMapNodeEntry,
  hits: TagMapNodeEntries,
  { cond = 'infer' }: FormulaArg = {}
): TagMapNodeEntries {
  const { listing, item, value } = listedBuff(name, display, cond)
  return [listing.buffs.add(item), value, ...namedEntries(name, hits)]
}

/** Each matching type gets the bonus. Use listedStat when the display needs a different stat. */
export function registerDmgTypeBuff(
  name: string,
  stat: Read,
  types: readonly DamageType[],
  value: NumNode,
  { cond, listedStat = stat }: FormulaArg & { listedStat?: Read } = {}
): TagMapNodeEntries {
  return registerHitBuff(
    name,
    listedStat.add(value),
    types.flatMap((type) => stat.addWithDmgType(type, value)),
    { cond }
  )
}

/** Also list the buff as an optimization target. */
export function registerBuffFormula(
  name: string,
  entry: TagMapNodeEntry
): TagMapNodeEntries {
  const { listing, item, value } = listedBuff(name, entry, 'infer')
  return [listing.buffs.add(item), listing.formulas.add(item), value, entry]
}

/** `namedEntries` name of the stats that Core Skill levels give every Agent */
export const coreSkillStats = 'coreSkillStats'

/** The entries that `namedEntries` was given, by their value */
const named = new WeakMap<AnyNode, { tag: Tag; name: string }[]>()

/**
 * Tells the damage tooltip which buff these entries are. Only needed if the buff
 * has a separate display entry or applies only to certain hits.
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

export function listingItem(t: Read, cond?: string | StrNode) {
  return tag(cond ?? t.ex ?? 'infer', t.tag)
}

/** Apply these buffs only to the named hit. */
export function hitBuffs(name: string, extra: TagMapNodeEntries) {
  return extra.map(({ tag, value }) => ({ tag: { ...tag, name }, value }))
}

/**
 * Lists a hit's `q` once under fixed tags, with a value that may read its whole
 * formula under other tags, or be another formula.
 * @param cond Hides the hit behind this check
 */
export function listedUnderFixedTags(
  name: string,
  dmgTag: DmgTag,
  q: 'standardDmg' | 'dazeBuildup' | 'anomBuildup',
  base: NumNode,
  value: NumNode,
  cond?: FormulaArg['cond'],
  extra: TagMapNodeEntries = []
): TagMapNodeEntries {
  const target = reader
    .name(name)
    .withTag({ et: 'display', qt: 'formula', q, ...dmgTag })
  return [
    ownBuff.listing.formulas.add(listingItem(target, cond)),
    target.add(value),
    ownBuff.formula[`${q}Base` as const].name(name).add(base),
    ...hitBuffs(name, extra),
  ]
}

/**
 * List the formula and scope its base and extra buffs to the same name.
 * Team listings still read the formula from its owner.
 */
function registerFormula(
  q: AbilityDim | DmgQ | 'shield' | 'heal',
  name: string,
  base: NumNode,
  cond?: string | StrNode,
  extra: TagMapNodeEntries = [],
  team = false
): TagMapNodeEntries {
  const listing = (team ? teamBuff : ownBuff).listing.formulas
  const formula = reader.withTag({ name, et: 'own', qt: 'formula', q })
  return [
    listing.add(listingItem(formula, cond)),
    ownBuff.formula[`${q}Base`].name(name).add(base),
    ...hitBuffs(name, extra),
  ]
}

/** Attach hit tags to the listing so the formula reads the matching bonuses. */
function taggedFormula(q: AbilityDim | 'anomalyDmg') {
  return (
    name: string,
    dmgTag: DmgTag,
    base: NumNode,
    { cond = 'infer' }: FormulaArg = {},
    ...extra: TagMapNodeEntries
  ) => registerFormula(q, name, base, tag(cond, dmgTag), extra)
}

export const customDmg = taggedFormula('standardDmg')
export const customSheerDmg = taggedFormula('sheerDmg')
export const customSharpDmg = taggedFormula('sharpDmg')
export const customAnomalyDmg = taggedFormula('anomalyDmg')
export const customDaze = taggedFormula('dazeBuildup')
export const customAnomalyBuildup = taggedFormula('anomBuildup')

function untaggedFormula(q: 'shield' | 'heal') {
  return (
    name: string,
    base: NumNode,
    { cond, team }: FormulaArg & { team?: boolean } = {},
    ...extra: TagMapNodeEntries
  ) => registerFormula(q, name, base, cond, extra, team)
}

export const customShield = untaggedFormula('shield')
export const customHeal = untaggedFormula('heal')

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
 * Register a value derived from final hits. Multipliers already apply to
 * the source hits, so put any extra buffs there. Optional damage tags
 * select the bonuses read inside `base`.
 */
export function customDerivedDmg(
  name: string,
  base: NumNode,
  { cond = 'infer', dmgTag = {} }: FormulaArg & { dmgTag?: DmgTag } = {}
): TagMapNodeEntries {
  return registerFormula('derivedDmg', name, base, tag(cond, dmgTag))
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
