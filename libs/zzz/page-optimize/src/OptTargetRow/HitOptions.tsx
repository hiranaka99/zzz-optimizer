import { withOverlay } from '@genshin-optimizer/zzz/formula'
import type { ResolvedTargetHit } from '@genshin-optimizer/zzz/formula-ui'
import { useTranslation } from 'react-i18next'
import { AttributeDropdown } from '../StatDropdowns'
import { AfterShockOverlayToggle } from './AfterShockOverlayToggle'
import { DimensionSelector } from './DimensionSelector'
import { SpecificDmgTypeSelector } from './SpecificDmgTypeSelector'
import { useChangeHit } from './useTargetHits'

/** What the player can choose for one hit, such as its attribute. */
export function HitOptions({
  hit,
  index,
  damageOnly,
}: {
  hit: ResolvedTargetHit
  index: number
  /** One of several hits can't measure anything but DMG. */
  damageOnly?: boolean
}) {
  const { t } = useTranslation('page_optimize')
  const change = useChangeHit(index)
  return (
    <>
      <DimensionSelector hit={hit} change={change} damageOnly={damageOnly} />
      <SpecificDmgTypeSelector hit={hit} change={change} />
      {hit.entry?.overlays?.attribute && hit.ref && (
        <AttributeDropdown
          stat={t('hitList.hitNumber', { number: index + 1 })}
          attribute={hit.ref.attribute}
          onChange={(attribute) =>
            change((ref) => withOverlay(ref, 'attribute', attribute))
          }
        />
      )}
      <AfterShockOverlayToggle hit={hit} change={change} />
    </>
  )
}
