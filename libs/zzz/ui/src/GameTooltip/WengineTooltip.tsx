import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { Translate } from '@genshin-optimizer/zzz/i18n/translate'
import { useTranslation } from 'react-i18next'
import {
  WengineName,
  WengineRefineDesc,
  WengineRefineName,
} from '../Wengine/WengineTrans'
import {
  GameTooltip,
  GameTooltipFlavor,
  GameTooltipHeader,
  GameTooltipSection,
  type TooltipWrapperProps,
} from './GameTooltip'

/** W-Engine effect at the given Phase, with the item's own description */
export function WengineTooltip({
  wengineKey,
  phase,
  ...wrapperProps
}: TooltipWrapperProps & {
  wengineKey: WengineKey
  phase: number
}) {
  return (
    <GameTooltip
      {...wrapperProps}
      title={<WengineTooltipContent wengineKey={wengineKey} phase={phase} />}
    />
  )
}

export function WengineTooltipContent({
  wengineKey,
  phase,
}: {
  wengineKey: WengineKey
  phase: number
}) {
  const { t } = useTranslation('ui')
  return (
    <>
      <GameTooltipHeader
        icon={wengineAsset(wengineKey, 'icon')}
        title={<WengineName wKey={wengineKey} />}
        meta={t('phase', { value: phase })}
      />
      <GameTooltipSection heading={<WengineRefineName wKey={wengineKey} />}>
        <WengineRefineDesc wKey={wengineKey} phase={phase} />
      </GameTooltipSection>
      <GameTooltipFlavor>
        <Translate ns={`wengine_${wengineKey}_gen`} key18="desc3" />
      </GameTooltipFlavor>
    </>
  )
}
