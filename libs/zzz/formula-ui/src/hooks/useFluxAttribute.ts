import type { Calculator } from '@genshin-optimizer/pando/engine'
import { allAttributeAnomalyKeys } from '@genshin-optimizer/zzz/consts'
import { remielleFluxAttribute, type Tag } from '@genshin-optimizer/zzz/formula'
import { useZzzCalcContext } from './useZzzCalcContext'

export function isLuminize(tag: Tag) {
  return (
    tag.sheet === 'Remielle' &&
    tag.q === 'derivedDmg' &&
    (tag.name?.endsWith('_luminize_dmg') ||
      tag.name?.endsWith('_specialLuminize_dmg') ||
      tag.name?.endsWith('_fullStoreLuminize_dmg'))
  )
}

/** Direct hits and Special Voidflares follow the next squad member. */
export function fluxAttribute(calc: Calculator) {
  const attribute: unknown = calc.compute(remielleFluxAttribute).val
  return allAttributeAnomalyKeys.find((key) => key === attribute)
}

export function useFluxAttribute(tag: Tag) {
  const calc = useZzzCalcContext()
  if (!calc || tag.sheet !== 'Remielle' || tag.q !== 'standardDmg') return
  return fluxAttribute(calc)
}
