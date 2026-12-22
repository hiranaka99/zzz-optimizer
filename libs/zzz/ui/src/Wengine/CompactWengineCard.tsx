import { CardThemed, ConditionalWrapper } from '@genshin-optimizer/common/ui'
import {
  getUnitStr,
  range,
  statKeyToFixed,
  toPercent,
} from '@genshin-optimizer/common/util'
import {
  wengineAsset,
  wenginePhaseIcon,
} from '@genshin-optimizer/zzz/assets/wengines'
import { rarityColor } from '@genshin-optimizer/zzz/consts'
import { useWengine } from '@genshin-optimizer/zzz/db-ui'
import {
  getWengineStat,
  getWengineStats,
} from '@genshin-optimizer/zzz/stats/wengine'
import { Box, CardActionArea, Skeleton, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { Suspense, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { NamedStatIcon, WideStatName, ZCard } from '../Components'
import { statHighlightSx, statOverlaySx } from '../context'
import { WengineTooltip } from '../GameTooltip'
import { COMPACT_CARD_HEIGHT_PX, EmptyCompactCard } from '../util'

export function CompactWengineCard({
  wengineId,
  onClick,
}: {
  wengineId: string | undefined
  onClick?: () => void
}) {
  const wrapperFunc = useCallback(
    (children: ReactNode) => (
      <CardActionArea sx={{ borderRadius: 0 }} onClick={() => onClick?.()}>
        {children}
      </CardActionArea>
    ),
    [onClick]
  )
  const falseWrapperFunc = useCallback(
    (children: ReactNode) => <Box>{children}</Box>,
    []
  )
  const wengine = useWengine(wengineId)
  const { t } = useTranslation(['page_wengine', 'wengineNames_gen'])
  if (!wengine) {
    return <EmptyCompactCard placeholder={t('notEquipped')} onClick={onClick} />
  }
  const wengineStat = getWengineStat(wengine.key)
  const wengineStats = getWengineStats(
    wengine.key,
    wengine.level,
    wengine.phase,
    wengine.modification
  )
  const mainStatKey = wengineStat['base_statkey']
  const substatKey = wengineStat['second_statkey']

  return (
    <ZCard bgt="dark">
      <Suspense
        fallback={
          <Skeleton
            variant="rectangular"
            sx={{
              width: '100%',
              height: `${COMPACT_CARD_HEIGHT_PX}px`,
            }}
          />
        }
      >
        <ConditionalWrapper
          condition={!!onClick}
          wrapper={wrapperFunc}
          falseWrapper={falseWrapperFunc}
        >
          <Box
            sx={{
              p: 0.5,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              height: `${COMPACT_CARD_HEIGHT_PX}px`,
              gap: 0.5,
            }}
          >
            <Box sx={{ display: 'flex', flexGrow: 1 }}>
              <WengineTooltip
                wengineKey={wengine.key}
                phase={wengine.phase}
                sx={{ display: 'flex' }}
              >
                <Box
                  component="img"
                  loading="lazy"
                  decoding="async"
                  alt={t(`wengineNames_gen:${wengine.key}`)}
                  src={wengineAsset(wengine.key, 'icon')}
                  sx={(theme) => ({
                    border: `${theme.spacing(0.5)} solid ${
                      theme.palette[rarityColor[wengineStat.rarity]].main
                    }`,
                    borderRadius: '12px',
                    background: theme.palette.contentLight.main,
                    width: `${COMPACT_CARD_HEIGHT_PX - 40}px`,
                    height: `${COMPACT_CARD_HEIGHT_PX - 40}px`,
                  })}
                />
              </WengineTooltip>

              <Box
                sx={{
                  ml: '10px',
                  flexGrow: 1,
                  minWidth: 0,
                  containerType: 'inline-size',
                  py: 0.5,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <Typography
                  data-stat={mainStatKey}
                  sx={{
                    ...statHighlightSx(mainStatKey),
                    display: 'flex',
                    alignItems: 'center',
                    fontWeight: 'bold',
                    gap: 1,
                    position: 'relative',
                    overflow: 'visible',
                    '::after': {
                      content: '""',
                      position: 'absolute',
                      left: '-5%',
                      width: '110%',
                      height: '150%',
                      borderRadius: 0.5,
                      ...statOverlaySx,
                    },
                  }}
                >
                  <NamedStatIcon statKey={mainStatKey} />
                  <span>{wengineStats[mainStatKey].toFixed()}</span>
                  <WideStatName statKey={mainStatKey} />
                </Typography>
                <Typography
                  data-stat={substatKey}
                  sx={{
                    ...statHighlightSx(substatKey),
                    display: 'flex',
                    alignItems: 'center',
                    fontWeight: 'bold',
                    gap: 1,
                    position: 'relative',
                    '::after': {
                      content: '""',
                      position: 'absolute',
                      left: '-5%',
                      width: '110%',
                      height: '150%',
                      borderRadius: 0.5,
                      ...statOverlaySx,
                    },
                  }}
                >
                  <NamedStatIcon statKey={substatKey} />
                  <span>
                    {toPercent(wengineStats[substatKey], substatKey).toFixed(
                      statKeyToFixed(substatKey)
                    )}
                    {getUnitStr(substatKey)}
                  </span>
                  <WideStatName statKey={substatKey} />
                </Typography>
              </Box>
            </Box>
            <CardThemed
              bgt="light"
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                px: 2,
              }}
            >
              <Typography
                sx={{
                  fontWeight: '900',
                }}
                variant="subtitle1"
                component="span"
              >
                {t('card.level', { value: wengine.level })}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                {range(1, 5).map((index: number) => (
                  <Box
                    component="img"
                    loading="lazy"
                    decoding="async"
                    key={`phase-active-${index}`}
                    alt=""
                    width={20}
                    height={21}
                    src={wenginePhaseIcon(
                      index <= wengine.phase ? 'singlePhase' : 'singleNonPhase'
                    )}
                  />
                ))}
              </Box>
            </CardThemed>
          </Box>
        </ConditionalWrapper>
      </Suspense>
    </ZCard>
  )
}
