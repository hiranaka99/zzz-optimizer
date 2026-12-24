import type { ResolvedTargetHit } from '@genshin-optimizer/zzz/formula-ui'
import { AfterShockOverlayToggle } from './AfterShockOverlayToggle'
import { AttributeOverlaySelector } from './AttributeOverlaySelector'
import { DimensionSelector } from './DimensionSelector'
import { SpecificDmgTypeSelector } from './SpecificDmgTypeSelector'
import { useChangeHit } from './useTargetHits'

export type HitOptionsProps = {
  hit: ResolvedTargetHit
  index: number
  /** One of several hits can't measure anything but DMG. */
  damageOnly?: boolean
}

/** What the player can choose for one hit, such as its attribute. */
export function HitOptions({ hit, index, damageOnly }: HitOptionsProps) {
  const change = useChangeHit(index)
  return (
    <>
      <DimensionSelector hit={hit} change={change} damageOnly={damageOnly} />
      <SpecificDmgTypeSelector hit={hit} change={change} />
      <AttributeOverlaySelector hit={hit} change={change} />
      <AfterShockOverlayToggle hit={hit} change={change} />
    </>
  )
}
