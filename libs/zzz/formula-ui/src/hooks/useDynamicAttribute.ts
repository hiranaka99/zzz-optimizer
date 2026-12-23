import type { Calculator, StrNode } from '@genshin-optimizer/pando/engine'
import {
  allAttributeKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  flavorMatchAttribute,
  remielleFluxAttribute,
  type Tag,
} from '@genshin-optimizer/zzz/formula'
import { useZzzCalcContext } from './useZzzCalcContext'

/**
 * What a Remielle Luminize target's store holds: ordinary Voidflares, Special
 * Voidflares or the full store with both
 */
export type LuminizeKind = 'ordinary' | 'special' | 'fullStore'
const luminizeSuffixes: Record<LuminizeKind, string> = {
  ordinary: '_luminize_dmg',
  special: '_specialLuminize_dmg',
  fullStore: '_fullStoreLuminize_dmg',
}
/** The kind of Luminize target a Remielle formula name is, if any */
export function luminizeKind(
  name: string | undefined
): LuminizeKind | undefined {
  if (!name) return undefined
  return (Object.keys(luminizeSuffixes) as LuminizeKind[]).find((kind) =>
    name.endsWith(luminizeSuffixes[kind])
  )
}

export function isLuminize(tag: Tag) {
  return (
    tag.sheet === 'Remielle' &&
    tag.q === 'derivedDmg' &&
    !!luminizeKind(tag.name ?? undefined)
  )
}

/**
 * Agents with hits whose attribute depends on the squad or a setting. Those
 * hits' tags have no attribute.
 */
const dynamicAttributes: Partial<
  Record<CharacterKey, { attribute: StrNode; has: (tag: Tag) => boolean }>
> = {
  Remielle: {
    attribute: remielleFluxAttribute,
    has: (tag) => tag.q === 'standardDmg',
  },
  Yuzuha: {
    attribute: flavorMatchAttribute,
    has: (tag) => !!tag.name?.startsWith('BasicAttackSugarburstSparkles'),
  },
}

/** Whether `dynamicAttribute` of the hit's agent is the hit's attribute */
export function hasDynamicAttribute(tag: Tag) {
  return !!dynamicAttributes[tag.sheet as CharacterKey]?.has(tag)
}

/** The current attribute of an agent's hits that `hasDynamicAttribute` */
export function dynamicAttribute(key: CharacterKey, calc: Calculator) {
  const node = dynamicAttributes[key]?.attribute
  if (!node) return
  const attribute: unknown = calc.compute(node).val
  return allAttributeKeys.find((key) => key === attribute)
}

/**
 * Attribute of Remielle's direct hits and Special Voidflares: the next squad
 * member's, or Lumiflux with no teammate
 */
export function fluxAttribute(calc: Calculator) {
  return dynamicAttribute('Remielle', calc)
}

export function useDynamicAttribute(tag: Tag) {
  const calc = useZzzCalcContext(hasDynamicAttribute(tag))
  if (!calc) return
  return dynamicAttribute(tag.sheet as CharacterKey, calc)
}
