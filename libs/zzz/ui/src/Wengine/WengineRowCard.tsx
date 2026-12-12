import { BootstrapTooltip, ImgIcon } from '@genshin-optimizer/common/ui'
import {
  getUnitStr,
  statKeyToFixed,
  toPercent,
} from '@genshin-optimizer/common/util'
import {
  specialtyDefIcon,
  wengineAsset,
  wenginePhaseIcon,
} from '@genshin-optimizer/zzz/assets'
import type { LocationKey, StatKey } from '@genshin-optimizer/zzz/consts'
import { rarityColor } from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext, useWengine } from '@genshin-optimizer/zzz/db-ui'
import { getWengineStat, getWengineStats } from '@genshin-optimizer/zzz/stats'
import EditIcon from '@mui/icons-material/Edit'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import { Box, IconButton, Skeleton, Typography } from '@mui/material'
import { memo, Suspense, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { StatDisplay } from '../Character'
import { LocationAutocomplete } from '../Character/LocationAutocomplete'
import { ZCard } from '../Components'
import { WengineName } from './WengineTrans'

export const WENGINE_ROW_CARD_HEIGHT_PX = 132

/**
 * Compact horizontal W-Engine card for the inventory grid.
 * Keeps the actions of the full card (equip, lock, edit) at about a third of its height.
 */
export const WengineRowCard = memo(function WengineRowCard({
  wengineId,
  onEdit,
}: {
  key: string //remount when id changes
  wengineId: string
  onEdit?: (id: string) => void
}) {
  const { t } = useTranslation(['page_wengine', 'ui'])
  const { database } = useDatabaseContext()
  const wengine = useWengine(wengineId)
  const onEditCB = useCallback(() => onEdit?.(wengineId), [wengineId, onEdit])
  const setLocation = useCallback(
    (location: LocationKey) => database.wengines.set(wengineId, { location }),
    [database.wengines, wengineId]
  )
  const onLockToggle = useCallback(
    () => database.wengines.set(wengineId, ({ lock }) => ({ lock: !lock })),
    [database.wengines, wengineId]
  )
  if (!wengine?.key) return null
  const { key, level, phase, modification, location, lock } = wengine
  const wengineStat = getWengineStat(key)
  const wengineStats = getWengineStats(key, level, phase, modification)
  const mainKey = wengineStat.base_statkey
  const subKey = wengineStat.second_statkey
  const color = rarityColor[wengineStat.rarity]
  return (
    <Suspense
      fallback={
        <Skeleton
          variant="rectangular"
          sx={{ width: '100%', height: WENGINE_ROW_CARD_HEIGHT_PX }}
        />
      }
    >
      <ZCard
        bgt="dark"
        sx={{
          height: WENGINE_ROW_CARD_HEIGHT_PX,
          p: 1,
          display: 'grid',
          gridTemplateColumns: '96px minmax(0, 1fr)',
          columnGap: 1.25,
        }}
      >
        {/* Art with level */}
        <Box
          sx={(theme) => ({
            position: 'relative',
            width: 96,
            height: '100%',
            borderRadius: 1,
            bgcolor: 'contentLight.main',
            borderBottom: `3px solid ${theme.palette[color].main}`,
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          })}
        >
          <Box
            component="img"
            loading="lazy"
            decoding="async"
            alt=""
            src={wengineAsset(key, 'icon')}
            sx={{ width: '100%', aspectRatio: '1', display: 'block' }}
          />
          <Typography
            component="span"
            sx={{
              position: 'absolute',
              left: 4,
              top: 4,
              px: 0.75,
              borderRadius: 999,
              bgcolor: 'rgba(0,0,0,0.85)',
              fontSize: 12,
              fontWeight: 700,
              lineHeight: '18px',
            }}
          >
            Lv.{level}
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.5,
              minWidth: 0,
            }}
          >
            <ImgIcon size={1.5} src={specialtyDefIcon(wengineStat.type)} />
            <Typography
              noWrap
              variant="subtitle2"
              sx={{ fontWeight: 'bold', minWidth: 0, flexGrow: 1 }}
            >
              <WengineName wKey={key} />
            </Typography>
            <Box
              component="img"
              loading="lazy"
              decoding="async"
              alt={`P${phase}`}
              src={wenginePhaseIcon(`p${phase}`)}
              sx={{
                height: 16,
                width: 44,
                flexShrink: 0,
                objectFit: 'contain',
              }}
            />
          </Box>
          <StatRow
            statKey={mainKey}
            value={wengineStats[mainKey]}
            color={`${color}.main`}
            bold
          />
          {subKey && <StatRow statKey={subKey} value={wengineStats[subKey]} />}
          <Box
            sx={{
              mt: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 0.25,
            }}
          >
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <LocationAutocomplete
                size="small"
                locKey={location}
                setLocKey={setLocation}
              />
            </Box>
            <BootstrapTooltip
              title={t(lock ? 'ui:locked' : 'ui:unlocked')}
              placement="top"
            >
              <IconButton
                size="small"
                onClick={onLockToggle}
                aria-label={t(lock ? 'ui:locked' : 'ui:unlocked')}
                aria-pressed={lock}
                color={lock ? 'warning' : 'default'}
              >
                {lock ? (
                  <LockIcon fontSize="small" />
                ) : (
                  <LockOpenIcon fontSize="small" />
                )}
              </IconButton>
            </BootstrapTooltip>
            {!!onEdit && (
              <BootstrapTooltip title={t('edit')} placement="top">
                <IconButton
                  size="small"
                  onClick={onEditCB}
                  aria-label={t('edit')}
                >
                  <EditIcon fontSize="small" />
                </IconButton>
              </BootstrapTooltip>
            )}
          </Box>
        </Box>
      </ZCard>
    </Suspense>
  )
})

function StatRow({
  statKey,
  value,
  color,
  bold,
}: {
  statKey: StatKey
  value: number
  color?: string
  bold?: boolean
}) {
  return (
    <Typography
      variant="body2"
      component="div"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        color,
        fontWeight: bold ? 'bold' : 500,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          flexGrow: 1,
          minWidth: 0,
          overflow: 'hidden',
          whiteSpace: 'nowrap',
        }}
      >
        <StatDisplay statKey={statKey} />
      </Box>
      <span>
        {toPercent(value, statKey).toFixed(statKeyToFixed(statKey))}
        {getUnitStr(statKey)}
      </span>
    </Typography>
  )
}
