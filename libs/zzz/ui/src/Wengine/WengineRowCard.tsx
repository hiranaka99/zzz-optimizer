import { ImgIcon } from '@genshin-optimizer/common/ui'
import {
  getUnitStr,
  statKeyToFixed,
  toPercent,
} from '@genshin-optimizer/common/util'
import { specialtyDefIcon } from '@genshin-optimizer/zzz/assets/common'
import {
  wengineAsset,
  wenginePhaseIcon,
} from '@genshin-optimizer/zzz/assets/wengines'
import type {
  LocationKey,
  SpecialtyKey,
  StatKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { ambiguousLevel, rarityColor } from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext, useWengine } from '@genshin-optimizer/zzz/db-ui'
import {
  getWengineStat,
  getWengineStats,
} from '@genshin-optimizer/zzz/stats/wengine'
import { Box, Typography } from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import { memo } from 'react'
import { StatDisplay } from '../Character/StatDisplay'
import { InventoryActions } from '../Components/InventoryActions'
import { ZCard } from '../Components/ZCard'
import { DeferredGameTooltip } from '../GameTooltip/GameTooltip'
import { WengineTooltipContent } from '../GameTooltip/WengineTooltip'
import { wengineLevelLabel } from './wengineLevelLabel'

// 80px art, 44px touch controls and the card's padding and rim.
export const WENGINE_ROW_CARD_HEIGHT_PX = 148

export type WengineCopyLabel = { name: string; level: string; phase: number }

/**
 * Compact horizontal W-Engine card for the inventory grid.
 * Keeps the actions of the full card (equip, lock, edit) at about a third of its height.
 */
export const WengineRowCard = memo(function WengineRowCard({
  wengineId,
  labels,
  onEdit,
  onMove,
}: {
  labels: {
    names: Record<WengineKey, string>
    rank: string
    specialties: Record<SpecialtyKey, string>
    level: (value: string) => string
    phase: (value: number) => string
    actions: (copy: WengineCopyLabel) => {
      owner: string
      edit: string
      locked: string
      unlocked: string
    }
  }
  wengineId: string
  onEdit?: (id: string) => void
  onMove: (id: string, location: LocationKey) => void
}) {
  const { database } = useDatabaseContext()
  const wengine = useWengine(wengineId)
  if (!wengine?.key) return null
  const { key, level, phase, modification, location, lock } = wengine
  const displayLevel = wengineLevelLabel(wengine)
  const actions = labels.actions({
    name: labels.names[key],
    level: displayLevel,
    phase,
  })
  const wengineStat = getWengineStat(key)
  const wengineStats = getWengineStats(key, level, phase, modification)
  const mainKey = wengineStat.base_statkey
  const subKey = wengineStat.second_statkey
  const color = rarityColor[wengineStat.rarity]
  return (
    <ZCard
      bgt="dark"
      sx={{
        height: WENGINE_ROW_CARD_HEIGHT_PX,
        boxSizing: 'border-box',
        p: 1,
        display: 'grid',
        gridTemplateColumns: '80px minmax(0, 1fr)',
        gridTemplateRows: '80px 1fr',
        columnGap: 1,
        '& .name': {
          typography: 'subtitle2',
          fontWeight: 'bold',
          lineHeight: '20px',
          color: 'inherit',
          background: 'none',
          border: 0,
          padding: 0,
          cursor: 'help',
          textAlign: 'left',
          // Ellipsize the start, preserving the distinguishing suffix. The
          // bdi keeps punctuation and brackets in the name's own direction.
          direction: 'rtl',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        },
      }}
    >
      {/* Art with level */}
      <Box
        sx={(theme) => ({
          position: 'relative',
          borderRadius: '50%',
          bgcolor: 'contentLight.main',
          border: `3px solid ${theme.palette[color].main}`,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        })}
      >
        <Box
          component="img"
          alt=""
          src={wengineAsset(key, 'icon')}
          loading="lazy"
          decoding="async"
          sx={{ width: '100%', aspectRatio: '1', display: 'block' }}
        />
        <Typography
          component="span"
          sx={{
            position: 'absolute',
            bottom: ambiguousLevel(level) ? 9 : 2,
            px: 0.5,
            borderRadius: 999,
            bgcolor: 'rgba(0,0,0,0.85)',
            fontSize: 12,
            fontWeight: 700,
            lineHeight: '18px',
          }}
        >
          {labels.level(displayLevel)}
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <DeferredGameTooltip
          className="name"
          title={<WengineTooltipContent wengineKey={key} phase={phase} />}
          openOnClick
        >
          <bdi>{labels.names[key]}</bdi>
        </DeferredGameTooltip>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            height: 20,
            typography: 'caption',
            color: 'text.secondary',
          }}
        >
          <Box component="strong" sx={{ color: `${color}.main`, fontSize: 14 }}>
            <span style={visuallyHidden}>{labels.rank} </span>
            {wengineStat.rarity}
          </Box>
          <ImgIcon
            size={1.5}
            src={specialtyDefIcon(wengineStat.type)}
            alt={labels.specialties[wengineStat.type]}
          />
          <Box component="span" sx={{ ml: 'auto' }}>
            {labels.phase(phase)}
          </Box>
          <Box
            component="img"
            loading="lazy"
            decoding="async"
            alt=""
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
      </Box>
      <InventoryActions
        wengineId={wengineId}
        location={location}
        locationLabel={actions.owner}
        setLocation={(location) => onMove(wengineId, location)}
        lock={lock}
        onLockToggle={() =>
          database.wengines.set(wengineId, ({ lock }) => ({ lock: !lock }))
        }
        onEdit={onEdit && (() => onEdit(wengineId))}
        labels={actions}
      />
    </ZCard>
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
        height: 20,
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
