import { CardThemed, ImgIcon } from '@genshin-optimizer/common/ui'
import { specialtyDefIcon } from '@genshin-optimizer/zzz/assets/common'
import type { WenginePhaseKey } from '@genshin-optimizer/zzz/assets/wengines'
import {
  wengineAsset,
  wenginePhaseIcon,
} from '@genshin-optimizer/zzz/assets/wengines'
import type { LocationKey, PhaseKey } from '@genshin-optimizer/zzz/consts'
import { useWengine } from '@genshin-optimizer/zzz/db-ui'
import type { IWengine } from '@genshin-optimizer/zzz/schema'
import {
  getWengineStat,
  getWengineStats,
} from '@genshin-optimizer/zzz/stats/wengine'
import { Box, Typography } from '@mui/material'
import { type JSX, memo } from 'react'
import { useTranslation } from 'react-i18next'
import { LocationAutocomplete } from '../Character/LocationAutocomplete'
import { GearCard, GearEditButton, GearMainStat } from '../Components/GearCard'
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
  if (!wengine) return null
  return (
    <WengineCardObj
      wengine={wengine}
      onEdit={onEdit && (() => onEdit(wengineId))}
      setLocation={(location) => moveWengine(wengineId, location)}
      onClick={onClick && (() => onClick(wengineId))}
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
  const { key, level = 0, phase = 1, location = '', modification = 0 } = wengine
  if (!key)
    return (
      <CardThemed>
        <Typography color="error">{t('notFound')}</Typography>
      </CardThemed>
    )
  const name = t(`wengineNames_gen:${key}`)
  const wengineStat = getWengineStat(key)
  const wengineStats = getWengineStats(key, level, modification)

  return (
    <GearCard
      kind="wengine"
      location={location}
      onClick={onClick}
      header={
        <>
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
              <ImgIcon size={2} src={specialtyDefIcon(wengineStat.type)} />{' '}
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
        </>
      }
      ownerControl={
        setLocation && (
          <LocationAutocomplete
            aria-label={t('card.owner', { name, level, phase })}
            locKey={location}
            setLocKey={setLocation}
          />
        )
      }
      actions={
        <>
          {onEdit && (
            <GearEditButton
              label={t('card.edit', { name, level, phase })}
              onEdit={onEdit}
            />
          )}
          {extraButtons}
        </>
      }
    >
      <GearMainStat
        rarity={wengineStat.rarity}
        statKey={wengineStat.base_statkey}
        value={wengineStats[wengineStat.base_statkey].toFixed()}
      />
      <WengineSubstatDisplay
        substatKey={wengineStat.second_statkey}
        substatValue={wengineStats[wengineStat.second_statkey]}
      />
    </GearCard>
  )
}
