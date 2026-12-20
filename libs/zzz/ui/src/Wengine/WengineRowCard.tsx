import {
  getUnitStr,
  statKeyToFixed,
  toPercent,
} from '@genshin-optimizer/common/util'
import { specialtyDefIcon } from '@genshin-optimizer/zzz/assets/common'
import {
  wenginePhaseIcon,
  wengineThumbnail,
} from '@genshin-optimizer/zzz/assets/wengines'
import type {
  LocationKey,
  SpecialtyKey,
  StatKey,
  WengineKey,
  WengineRarityKey,
} from '@genshin-optimizer/zzz/consts'
import { ambiguousLevel, rarityColor } from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext, useWengine } from '@genshin-optimizer/zzz/db-ui'
import {
  getWengineStat,
  getWengineStats,
} from '@genshin-optimizer/zzz/stats/wengine'
import { styled } from '@mui/material'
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

const Card = styled(ZCard, { shouldForwardProp: (key) => key !== 'rarity' })<{
  rarity: WengineRarityKey
}>(({ theme, rarity }) => ({
  height: WENGINE_ROW_CARD_HEIGHT_PX,
  boxSizing: 'border-box',
  padding: 8,
  display: 'grid',
  gridTemplateColumns: '80px minmax(0, 1fr)',
  gridTemplateRows: '80px 1fr',
  columnGap: 8,
  '& .art': {
    position: 'relative',
    borderRadius: '50%',
    backgroundColor: theme.palette.contentLight.main,
    border: `3px solid ${theme.palette[rarityColor[rarity]].main}`,
    overflow: 'hidden',
    display: 'flex',
    justifyContent: 'center',
  },
  '& .art img': { width: '100%', height: '100%', display: 'block' },
  '& .level': {
    position: 'absolute',
    padding: '0 4px',
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.85)',
    fontSize: 12,
    fontWeight: 700,
    lineHeight: '18px',
  },
  '& .details': { display: 'flex', flexDirection: 'column', minWidth: 0 },
  '& .name': {
    ...theme.typography.subtitle2,
    fontWeight: 'bold',
    lineHeight: '20px',
    color: 'inherit',
    background: 'none',
    border: 0,
    padding: 0,
    cursor: 'help',
    textAlign: 'left',
    // Ellipsize the start to preserve the distinguishing suffix.
    direction: 'rtl',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  '& .meta, & .stat': {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    height: 20,
  },
  '& .meta': {
    ...theme.typography.caption,
    color: theme.palette.text.secondary,
  },
  '& .meta strong': { fontSize: 14 },
  '& .specialty': { width: '1.5em', height: '1.5em' },
  '& .phase': { marginLeft: 'auto' },
  '& .phaseIcon': {
    height: 16,
    width: 44,
    flexShrink: 0,
    objectFit: 'contain',
  },
  '& .stat': {
    ...theme.typography.body2,
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
  },
  '& .stat > span:first-of-type': {
    flexGrow: 1,
    minWidth: 0,
    overflow: 'hidden',
    whiteSpace: 'nowrap',
  },
  '& .meta strong, & .stat.main': {
    fontWeight: 'bold',
    color: theme.palette[rarityColor[rarity]].main,
  },
}))

/**
 * Compact horizontal W-Engine card for the inventory grid.
 * Keeps the actions of the full card (equip, lock, edit) at about a third of its height.
 */
export const WengineRowCard = memo(function WengineRowCard({
  wengineId,
  imagePriority,
  labels,
  onEdit,
  onMove,
}: {
  labels: {
    names: Record<WengineKey, string>
    rank: string
    specialties: Record<SpecialtyKey, string>
    level: string
    phase: string
    owner: string
    locked: string
    unlocked: string
    edit: string
  }
  wengineId: string
  imagePriority?: 'high' | 'auto'
  onEdit?: (id: string) => void
  onMove: (id: string, location: LocationKey) => void
}) {
  const { database } = useDatabaseContext()
  const wengine = useWengine(wengineId)
  if (!wengine?.key) return null
  const { key, level, phase, modification, location, lock } = wengine
  const displayLevel = wengineLevelLabel(wengine)
  const copyLabel = (template: string) =>
    template
      .replaceAll('{{level}}', displayLevel)
      .replaceAll('{{phase}}', String(phase))
      .replaceAll('{{name}}', () => labels.names[key])
  const wengineStat = getWengineStat(key)
  const wengineStats = getWengineStats(key, level, phase, modification)
  const mainKey = wengineStat.base_statkey
  const subKey = wengineStat.second_statkey
  return (
    <Card bgt="dark" rarity={wengineStat.rarity}>
      <div className="art">
        <img
          alt=""
          src={wengineThumbnail(key)}
          loading={imagePriority ? 'eager' : 'lazy'}
          fetchPriority={imagePriority}
          decoding="async"
        />
        <span
          className="level"
          style={{ bottom: ambiguousLevel(level) ? 9 : 2 }}
        >
          {labels.level.replace('{{value}}', displayLevel)}
        </span>
      </div>
      <div className="details">
        <DeferredGameTooltip
          className="name"
          title={<WengineTooltipContent wengineKey={key} phase={phase} />}
          openOnClick
        >
          <bdi>{labels.names[key]}</bdi>
        </DeferredGameTooltip>
        <div className="meta">
          <strong>
            <span style={visuallyHidden}>{labels.rank} </span>
            {wengineStat.rarity}
          </strong>
          <img
            className="specialty"
            loading="lazy"
            decoding="async"
            src={specialtyDefIcon(wengineStat.type)}
            alt={labels.specialties[wengineStat.type]}
          />
          <span className="phase">
            {labels.phase.replace('{{value}}', String(phase))}
          </span>
          <img
            className="phaseIcon"
            loading="lazy"
            decoding="async"
            alt=""
            src={wenginePhaseIcon(`p${phase}`)}
          />
        </div>
        <StatRow statKey={mainKey} value={wengineStats[mainKey]} main />
        {subKey && <StatRow statKey={subKey} value={wengineStats[subKey]} />}
      </div>
      <InventoryActions
        wengineId={wengineId}
        location={location}
        locationLabel={copyLabel(labels.owner)}
        setLocation={(location) => onMove(wengineId, location)}
        lock={lock}
        onLockToggle={() => database.wengines.set(wengineId, { lock: !lock })}
        onEdit={onEdit && (() => onEdit(wengineId))}
        labels={{
          edit: copyLabel(labels.edit),
          unlocked: copyLabel(labels.unlocked),
          locked: copyLabel(labels.locked),
        }}
      />
    </Card>
  )
})

function StatRow({
  statKey,
  value,
  main,
}: {
  statKey: StatKey
  value: number
  main?: boolean
}) {
  return (
    <div className={main ? 'stat main' : 'stat'}>
      <StatDisplay statKey={statKey} />
      <span>
        {toPercent(value, statKey).toFixed(statKeyToFixed(statKey))}
        {getUnitStr(statKey)}
      </span>
    </div>
  )
}
