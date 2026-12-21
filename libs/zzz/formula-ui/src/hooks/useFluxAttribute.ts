import type { Calculator } from '@genshin-optimizer/pando/engine'
import { allAttributeKeys } from '@genshin-optimizer/zzz/consts'
import { remielleFluxAttribute, type Tag } from '@genshin-optimizer/zzz/formula'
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
 * Attribute of Remielle's direct hits and Special Voidflares: the next squad
 * member's, or Lumiflux with no teammate
 */
export function fluxAttribute(calc: Calculator) {
  const attribute: unknown = calc.compute(remielleFluxAttribute).val
  return allAttributeKeys.find((key) => key === attribute)
}

export function useFluxAttribute(tag: Tag) {
  const calc = useZzzCalcContext(
    tag.sheet === 'Remielle' && tag.q === 'standardDmg'
  )
  if (!calc) return
  return fluxAttribute(calc)
}
