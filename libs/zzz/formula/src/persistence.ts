import {
  type AttributeKey,
  allAttributeKeys,
  allCharacterKeys,
  allWengineKeys,
  type CharacterKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import type { DamageType, own } from './data/util'

export { remielleSpecialSources } from './data/char/remielleSpecialSources'
export { isMember } from './data/util/members'

/** Catalog/DB namespace for listing stats. Not a Pando sheet. */
export const STAT_SHEET = 'stat'

export type FormulaSheet = CharacterKey | WengineKey | typeof STAT_SHEET

const formulaSheetSet = new Set<string>([
  STAT_SHEET,
  ...allCharacterKeys,
  ...allWengineKeys,
])

export function isFormulaSheet(
  sheet: string | null | undefined
): sheet is FormulaSheet {
  return !!sheet && formulaSheetSet.has(sheet)
}

export type SpecificDmgTypeKey = Exclude<
  DamageType,
  'anomaly' | 'disorder' | 'aftershock' | 'elemental' | 'vortex'
>

export const specificDmgTypeKeys: SpecificDmgTypeKey[] = [
  'basic',
  'dash',
  'dodgeCounter',
  'special',
  'exSpecial',
  'chain',
  'ult',
  'quickAssist',
  'defensiveAssist',
  'evasiveAssist',
  'assistFollowUp',
  'counterAssist',
]

function isSpecificDmgTypeKey(key: string): key is SpecificDmgTypeKey {
  return specificDmgTypeKeys.includes(key as SpecificDmgTypeKey)
}

export type FormulaRef = {
  sheet: FormulaSheet
  name: string
  dim: string
  damageType1?: SpecificDmgTypeKey
  damageType2?: 'aftershock' | 'abloom'
  attribute?: AttributeKey
}

/**
 * The quantities that are DMG. Direct hits have the first three, Anomaly,
 * Disorder, Vortex and Abloom hits the fourth, and hits that add up DMG of
 * other hits the last one.
 */
const damageDims: readonly string[] = [
  'standardDmg',
  'sheerDmg',
  'sharpDmg',
  'anomalyDmg',
  'derivedDmg',
] satisfies (keyof typeof own.formula)[]

/** Whether a target is DMG, the only thing that several hits can add up. */
export const isDamageRef = ({
  sheet,
  dim,
}: Pick<FormulaRef, 'sheet' | 'dim'>): boolean =>
  sheet !== STAT_SHEET && damageDims.includes(dim)

export type OverlayInput = {
  damageType1?: string | undefined
  damageType2?: string | undefined
  attribute?: string | undefined
}

export type CatalogOverlays = {
  damageType1?: boolean
  damageType2?: boolean
  attribute?: boolean
}

export function overlayFields(
  ref: OverlayInput,
  overlays: CatalogOverlays | undefined
): Pick<FormulaRef, 'damageType1' | 'damageType2' | 'attribute'> {
  const damageType1 =
    overlays?.damageType1 &&
    ref.damageType1 &&
    isSpecificDmgTypeKey(ref.damageType1)
      ? ref.damageType1
      : undefined
  const damageType2 =
    overlays?.damageType2 &&
    (ref.damageType2 === 'aftershock' || ref.damageType2 === 'abloom')
      ? ref.damageType2
      : undefined
  const attribute =
    overlays?.attribute &&
    ref.attribute &&
    (allAttributeKeys as readonly string[]).includes(ref.attribute)
      ? (ref.attribute as AttributeKey)
      : undefined

  return {
    ...(damageType1 ? { damageType1 } : {}),
    ...(damageType2 ? { damageType2 } : {}),
    ...(attribute ? { attribute } : {}),
  }
}

function persistString(
  o: Record<string, unknown>,
  key: string
): string | undefined {
  const value = o[key]
  return typeof value === 'string' ? value : undefined
}

/** Check the wire shape without consulting the sheet or migrating its target. */
export function parseFormulaRef(raw: unknown): FormulaRef | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  const sheet = persistString(o, 'sheet')
  const name = persistString(o, 'name')
  const dim = persistString(o, 'dim')
  if (!sheet || !name || !dim || !isFormulaSheet(sheet)) return undefined
  const damageType1 = persistString(o, 'damageType1')
  const damageType2 = persistString(o, 'damageType2')
  const attribute = persistString(o, 'attribute')
  return {
    sheet,
    name,
    dim,
    ...overlayFields(
      { damageType1, damageType2, attribute },
      { damageType1: true, damageType2: true, attribute: true }
    ),
  }
}

/**
 * Agents used to list one hit that added up every active Abloom source. A
 * target still saved on it can only be moved once the squad is known, so
 * loading keeps it for `moveCombinedAbloomTarget`.
 */
export function parseCombinedAbloomTarget(
  raw: unknown,
  mainKey: CharacterKey
): FormulaRef | undefined {
  const ref = parseFormulaRef(raw)
  if (!ref || ref.sheet !== mainKey) return undefined
  const { sheet, name, dim } = ref
  return name === 'abloomDmgInst' && dim === 'anomalyDmg'
    ? { sheet, name, dim }
    : undefined
}

/** Anomaly conditionals that describe the enemy, so the squad shares them */
const sharedAnomalyConditionals: ReadonlySet<string> = new Set([
  'windswept',
  'vortexWindsweptFirst',
  'contaminatedAttribute',
  'enemyAnomaly',
  'enemyAnomalyBuilder',
])

/** One value per frame, shared by the main agent and teammate controls. */
export function isSharedConditional(sheet: string, condKey: string) {
  return sheet === 'anomaly' && sharedAnomalyConditionals.has(condKey)
}
