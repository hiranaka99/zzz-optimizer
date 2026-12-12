import { allAttributeAnomalyKeys } from '@genshin-optimizer/zzz/consts'
import { remielleFluxAttribute, type Tag } from '@genshin-optimizer/zzz/formula'
import { useZzzCalcContext } from './useZzzCalcContext'

/** Resolve the label from the current squad, never from a saved target. */
export function useFluxAttribute(tag: Tag) {
  const calc = useZzzCalcContext()
  if (!calc || tag.sheet !== 'Remielle' || tag.q !== 'standardDmg') return
  const attribute: unknown = calc.compute(remielleFluxAttribute).val
  return allAttributeAnomalyKeys.find((key) => key === attribute)
}
