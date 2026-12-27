import {
  BootstrapTooltip,
  CardThemed,
  ConditionalWrapper,
  ImgIcon,
} from '@genshin-optimizer/common/ui'
import { specialtyDefIcon } from '@genshin-optimizer/zzz/assets/common'
import type { WenginePhaseKey } from '@genshin-optimizer/zzz/assets/wengines'
import {
  wengineAsset,
  wenginePhaseIcon,
} from '@genshin-optimizer/zzz/assets/wengines'
import type { PhaseKey } from '@genshin-optimizer/zzz/consts'
import { type LocationKey, rarityColor } from '@genshin-optimizer/zzz/consts'
import { useWengine } from '@genshin-optimizer/zzz/db-ui'
import type { IWengine } from '@genshin-optimizer/zzz/schema'
import {
  getWengineStat,
  getWengineStats,
} from '@genshin-optimizer/zzz/stats/wengine'
import Edit from '@mui/icons-material/Edit'
import {
  Box,
  Button,
  CardActionArea,
  CardContent,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import type { JSX, ReactNode } from 'react'
import { memo, Suspense, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { LocationAutocomplete } from '../Character/LocationAutocomplete'
import { LocationName } from '../Character/LocationName'
import { StatDisplay } from '../Character/StatDisplay'
import { ZCard } from '../Components'
import { WengineTooltip } from '../GameTooltip'
import { useGearMoves } from '../GearMove'
import { WengineSubstatDisplay } from './WengineSubstatDisplay'

const wenginePhaseIconsMap: Record<PhaseKey, WenginePhaseKey> = {
  1: 'p1',
  2: 'p2',
  3: 'p3',
  4: 'p4',
  5: 'p5',
}
export const WengineCard = memo(function WengineCard({
  wengineId,
  onEdit,
  onClick,
}: {
  wengineId: string
  onEdit?: (id: string) => void
  onClick?: (id: string) => void
}) {
  const { moveWengine } = useGearMoves()
  const wengine = useWengine(wengineId)
  const onEditCB = useCallback(() => onEdit?.(wengineId), [wengineId, onEdit])
  const onClickCB = useCallback(
    () => onClick?.(wengineId),
    [wengineId, onClick]
  )
  const setLocation = useCallback(
    (location: LocationKey) => moveWengine(wengineId, location),
    [moveWengine, wengineId]
  )
  if (!wengine) return null
  return (
    <WengineCardObj
      wengine={wengine}
      onEdit={onEdit && onEditCB}
      setLocation={setLocation}
      onClick={onClick && onClickCB}
    />
  )
})
export function WengineCardObj({
  wengine,
  onClick,
  onEdit,
  setLocation,
  extraButtons,
}: {
  wengine: IWengine
  onClick?: () => void
  onEdit?: () => void
  setLocation?: (lk: LocationKey) => void
  extraButtons?: JSX.Element
}) {
  const { t } = useTranslation(['page_wengine', 'wengineNames_gen'])
  const wrapperFunc = useCallback(
    (children: ReactNode) => (
      <CardActionArea onClick={onClick}>{children}</CardActionArea>
    ),
    [onClick]
  )
  const falseWrapperFunc = useCallback(
    (children: ReactNode) => <Box>{children}</Box>,
    []
  )
  const { key, level = 0, phase = 1, location = '', modification = 0 } = wengine
  if (!key)
    return (
      <CardThemed>
        <Typography color="error">{t('notFound')}</Typography>
      </CardThemed>
    )
  const name = t(`wengineNames_gen:${key}`)
  const wengineStat = getWengineStat(key)
  const wengineStats = getWengineStats(key, level, phase, modification)

  return (
    <Suspense
      fallback={
        <Skeleton
          variant="rectangular"
          sx={{ width: '100%', height: '100%', minHeight: 350 }}
        />
      }
    >
      <ZCard
        bgt="dark"
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          flexGrow: 1,
        }}
      >
        <ConditionalWrapper
          condition={!!onClick}
          wrapper={wrapperFunc}
          falseWrapper={falseWrapperFunc}
        >
          <CardContent>
            <CardThemed bgt="light" sx={{ borderRadius: '12px' }}>
              <CardContent
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  paddingBottom: '0 !important',
                }}
              >
                <WengineTooltip
                  wengineKey={key}
                  phase={phase}
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    maxWidth: '100%',
                  }}
                >
                  <Typography
                    noWrap
                    variant="subtitle1"
                    align="center"
                    sx={{
                      fontWeight: 'bold',
                      maxWidth: '100%',
                      width: '200px',
                    }}
                  >
                    {
                      <ImgIcon
                        size={2}
                        src={specialtyDefIcon(wengineStat.type)}
                      />
                    }{' '}
                    {name}
                  </Typography>
                  <Box
                    component="img"
                    loading="lazy"
                    decoding="async"
                    alt=""
                    src={wengineAsset(key, 'icon')}
                    sx={{
                      width: '150px',
                      height: '150px',
                    }}
                  />
                </WengineTooltip>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    width: '100%',
                    alignItems: 'center',
                  }}
                >
                  <Typography
                    sx={{
                      fontWeight: 'bold',
                    }}
                    variant="h6"
                  >
                    {t('card.level', { value: level })}
                  </Typography>
                  <Box>
                    <ImgIcon
                      size={3}
                      src={wenginePhaseIcon(wenginePhaseIconsMap[phase])}
                      style={{
                        paddingBlock: '10px',
                        marginTop: 0,
                        marginBottom: 0,
                        width: '5em',
                      }}
                    />{' '}
                  </Box>
                </Box>
              </CardContent>
            </CardThemed>
            <Stack spacing={1} sx={{ pt: 1 }}>
              <Box
                sx={{
                  display: 'flex',
                  gap: 1,
                  alignItems: 'center',
                  width: '100%',
                  color: `${rarityColor[wengineStat.rarity]}.main`,
                }}
              >
                <Typography
                  variant="subtitle1"
                  noWrap
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    flexGrow: 1,
                    fontWeight: 'bold',
                  }}
                >
                  <StatDisplay statKey={wengineStat['base_statkey']} />
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
                  {wengineStats[wengineStat['base_statkey']].toFixed()}
                </Typography>
              </Box>
              <WengineSubstatDisplay
                substatKey={wengineStat['second_statkey']}
                substatValue={wengineStats[wengineStat['second_statkey']]}
              />
            </Stack>
          </CardContent>
        </ConditionalWrapper>

        <Box
          sx={{
            flexGrow: 1,
          }}
        />
        <Box
          sx={{
            p: 1,
            display: 'flex',
            gap: 1,
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Box sx={{ flexGrow: 1 }}>
            {setLocation ? (
              <LocationAutocomplete
                aria-label={t('card.owner', { name, level, phase })}
                locKey={location}
                setLocKey={setLocation}
              />
            ) : (
              <LocationName location={location} />
            )}
          </Box>
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              alignItems: 'stretch',
              height: '100%',
              '& .MuiButton-root': { minWidth: 0, height: '100%' },
            }}
          >
            {!!onEdit && (
              <BootstrapTooltip
                title={t('card.edit', { name, level, phase })}
                placement="top"
                arrow
              >
                <Button color="info" size="small" onClick={onEdit}>
                  <Edit />
                </Button>
              </BootstrapTooltip>
            )}
            {extraButtons}
          </Box>
        </Box>
      </ZCard>
    </Suspense>
  )
}
