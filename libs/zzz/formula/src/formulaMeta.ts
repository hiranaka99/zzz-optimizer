import { isSkillKey, type SkillKey } from '@genshin-optimizer/zzz/consts'
import type { Tag } from './data/util'

export const abilityDims = [
  'standardDmg',
  'sheerDmg',
  'sharpDmg',
  'dazeBuildup',
  'anomBuildup',
] as const
export type AbilityDim = (typeof abilityDims)[number]

const dmgAbilityDims = ['standardDmg', 'sheerDmg', 'sharpDmg'] as const

/** Formula `q`s of DMG computed from the hit's own multipliers. `hitDmg` reads these. */
export const hitDmgQs = [...dmgAbilityDims, 'anomalyDmg'] as const
export type HitDmgQ = (typeof hitDmgQs)[number]

/** Direct hits, Anomaly (including Disorder, Vortex and Abloom), and DMG derived from other hits. */
export const dmgQs = [...hitDmgQs, 'derivedDmg'] as const
export type DmgQ = (typeof dmgQs)[number]

export function isHitDmgQ(q: string | null | undefined): q is HitDmgQ {
  return !!q && (hitDmgQs as readonly string[]).includes(q)
}

export function isDmgQ(q: string | null | undefined): q is DmgQ {
  return !!q && (dmgQs as readonly string[]).includes(q)
}

export function isAbilityDim(q: string | null | undefined): q is AbilityDim {
  return !!q && (abilityDims as readonly string[]).includes(q)
}

/** The skill that a hit's `skillType1` names, such as `basic` for `basicSkill` */
export function skillFromSkillType(
  skillType: string | null | undefined
): SkillKey | undefined {
  if (!skillType?.endsWith('Skill')) return undefined
  const skill = skillType.slice(0, -'Skill'.length)
  return isSkillKey(skill) ? skill : undefined
}

/** Base ability hit name without `:standardDmg` meta suffix. */
export function abilityBaseName(name: string | null | undefined): string {
  if (!name) return ''
  return name.split(':')[0]
}

const AFTERSHOCK_HIT_SUFFIX = /_aftershock\d+$/

/** Split `AbilityName_0` or `AbilityName_aftershock0` into ability key + hit index. */
export function parseAbilityHitFromName(baseName: string): {
  abilityKey: string
  hitIndex?: string
} {
  const withoutAftershock = baseName.replace(AFTERSHOCK_HIT_SUFFIX, '')
  const underscoreIdx = withoutAftershock.lastIndexOf('_')
  if (underscoreIdx === -1) return { abilityKey: withoutAftershock }

  const hitIndex = withoutAftershock.slice(underscoreIdx + 1)
  if (!/^\d+$/.test(hitIndex)) return { abilityKey: withoutAftershock }

  return {
    abilityKey: withoutAftershock.slice(0, underscoreIdx),
    hitIndex,
  }
}

/** Meta map key for a formula listing (`Ability_0:standardDmg` when ambiguous). */
export function formulaMetaKey(
  abilityName: string,
  q: string,
  ambiguous = false
): string {
  if (ambiguous && isAbilityDim(q)) return `${abilityName}:${q}`
  return abilityName
}

/** Unique key while extracting formulas before per-sheet disambiguation. */
export function provisionalFormulaMetaKey(
  abilityName: string,
  q: string
): string {
  return `${abilityName}\0${q}`
}

/** Assign bare or colon keys from ability-dim sibling counts per `tag.name`. */
export function normalizeSheetFormulaKeys<
  T extends { name: string; tag?: Tag },
>(sheetFormulas: Record<string, T> | T[]): Record<string, T> {
  const abilityDimCount = new Map<string, number>()
  for (const entry of Object.values(sheetFormulas)) {
    const name = entry.tag?.name
    const q = entry.tag?.q
    if (name && isAbilityDim(q)) {
      abilityDimCount.set(name, (abilityDimCount.get(name) ?? 0) + 1)
    }
  }

  const out: Record<string, T> = {}
  for (const entry of Object.values(sheetFormulas)) {
    const name = entry.tag?.name ?? entry.name
    const q = entry.tag?.q ?? ''
    const ambiguous = (abilityDimCount.get(name) ?? 0) > 1
    const key = formulaMetaKey(name, q, ambiguous)
    out[key] = { ...entry, name: key }
  }
  return out
}
