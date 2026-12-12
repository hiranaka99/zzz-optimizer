import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import { useTranslation } from 'react-i18next'
import { DiscSet2p, DiscSet4p, DiscSetName } from '../Disc/DiscTrans'
import {
  GameTooltip,
  GameTooltipHeader,
  GameTooltipSection,
  type TooltipWrapperProps,
} from './GameTooltip'

/**
 * 2-piece and 4-piece bonuses of a Disc set. With `pieces`, bonuses that
 * aren't active at that piece count are greyed out.
 */
export function DiscSetTooltip({
  setKey,
  pieces,
  ...wrapperProps
}: TooltipWrapperProps & {
  setKey: DiscSetKey
  pieces?: number
}) {
  return (
    <GameTooltip
      {...wrapperProps}
      title={<DiscSetTooltipContent setKey={setKey} pieces={pieces} />}
    />
  )
}

export function DiscSetTooltipContent({
  setKey,
  pieces,
}: {
  setKey: DiscSetKey
  pieces?: number
}) {
  const { t } = useTranslation('disc')
  return (
    <>
      <GameTooltipHeader
        icon={discDefIcon(setKey)}
        title={<DiscSetName setKey={setKey} />}
      />
      <GameTooltipSection
        heading={t('setEffectNum', { setNum: 2 })}
        inactive={pieces !== undefined && pieces < 2}
      >
        <DiscSet2p setKey={setKey} />
      </GameTooltipSection>
      <GameTooltipSection
        heading={t('setEffectNum', { setNum: 4 })}
        inactive={pieces !== undefined && pieces < 4}
      >
        <DiscSet4p setKey={setKey} />
      </GameTooltipSection>
    </>
  )
}
