import { CardThemed } from '@genshin-optimizer/common/ui'
import { range, statValueString } from '@genshin-optimizer/common/util'
import {
  wengineAsset,
  wenginePhaseIcon,
} from '@genshin-optimizer/zzz/assets/wengines'
import { rarityColor } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine } from '@genshin-optimizer/zzz/db'
import {
  getWengineStat,
  getWengineStats,
} from '@genshin-optimizer/zzz/stats/wengine'
import { Box, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { NamedStatIcon, WideStatName } from '../Components'
import { compactStatSx } from '../context'
import { WengineTooltip } from '../GameTooltip'
import { COMPACT_CARD_HEIGHT_PX, CompactCard, EmptyCompactCard } from '../util'

export function CompactWengineCard({
  wengine,
  onClick,
}: {
  wengine: ICachedWengine | undefined
  onClick?: () => void
}) {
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
    <CompactCard onClick={onClick}>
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
            {[mainStatKey, substatKey].map((statKey) => (
              <Typography
                key={statKey}
                data-stat={statKey}
                sx={compactStatSx(statKey, 'wengine')}
              >
                <NamedStatIcon statKey={statKey} />
                <span>{statValueString(wengineStats[statKey], statKey)}</span>
                <WideStatName statKey={statKey} />
              </Typography>
            ))}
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
    </CompactCard>
  )
}
