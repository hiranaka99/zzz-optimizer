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
} from '@genshin-optimizer/zzz/consts'
import { ambiguousLevel, rarityColor } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext, useWengine } from '@genshin-optimizer/zzz/db-ui'
import {
  getWengineStat,
  getWengineStats,
} from '@genshin-optimizer/zzz/stats/wengine'
import { visuallyHidden } from '@mui/utils'
import { memo } from 'react'
import { StatDisplay } from '../Character/StatDisplay'
import { InventoryActions } from '../Components/InventoryActions'
import { WengineTooltipContent } from '../GameTooltip/WengineTooltip'
import { wengineLevelLabel } from './wengineLevelLabel'

export { WENGINE_ROW_CARD_HEIGHT_PX } from '../Components/InventoryStyles'

type WengineLabels = {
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

// Row unmounts should not invalidate the formatted copy. Database snapshots
// are immutable, and a locale change replaces the shared label templates.
const details = new WeakMap<ICachedWengine, ReturnType<typeof formatRow>>()

function rowDetails(wengine: ICachedWengine, labels: WengineLabels) {
  const cached = details.get(wengine)
  if (cached?.labels === labels) return cached
  const row = formatRow(wengine, labels)
  details.set(wengine, row)
  return row
}

function formatRow(wengine: ICachedWengine, labels: WengineLabels) {
  const { key, level, phase, modification } = wengine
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
  return {
    labels,
    wengineStat,
    wengineStats,
    mainKey,
    subKey,
    levelLabel: labels.level.replace('{{value}}', displayLevel),
    phaseLabel: labels.phase.replace('{{value}}', String(phase)),
    owner: copyLabel(labels.owner),
    actions: {
      edit: copyLabel(labels.edit),
      unlocked: copyLabel(labels.unlocked),
      locked: copyLabel(labels.locked),
    },
  }
}

/**
 * Compact horizontal W-Engine card for the inventory grid.
 * Keeps the actions of the full card (equip, lock, edit) at about a third of its height.
 */
export const WengineRowCard = memo(function WengineRowCard({
  wengine,
  imagePriority,
  locked,
  labels,
  onEdit,
  onMove,
}: {
  labels: WengineLabels
  wengine: ICachedWengine
  locked: boolean
  imagePriority?: 'high' | 'auto'
  onEdit?: (id: string) => void
  onMove: (id: string, location: LocationKey) => void
}) {
  const { database } = useDatabaseContext()
  const wengineId = wengine.id
  const { key, level, phase, location, lock } = wengine
  const {
    wengineStat,
    wengineStats,
    mainKey,
    subKey,
    levelLabel,
    phaseLabel,
    owner,
    actions,
  } = rowDetails(wengine, labels)
  return (
    <div
      className={`inventory-card wengine-row ${rarityColor[wengineStat.rarity]}`}
    >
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
          {levelLabel}
        </span>
      </div>
      <div className="details">
        <button
          type="button"
          className="name"
          data-inventory-tooltip={wengineId}
          data-open-on-click
        >
          <bdi>{labels.names[key]}</bdi>
        </button>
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
          <span className="phase">{phaseLabel}</span>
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
        inventoryLocked={locked}
        wengineId={wengineId}
        location={location}
        locationLabel={owner}
        setLocation={(location) => onMove(wengineId, location)}
        lock={lock}
        onLockToggle={() => database.wengines.set(wengineId, { lock: !lock })}
        onEdit={onEdit && (() => onEdit(wengineId))}
        labels={actions}
      />
    </div>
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

export function WengineRowTooltip({ id }: { id: string }) {
  const item = useWengine(id)
  return item ? (
    <WengineTooltipContent wengineKey={item.key} phase={item.phase} />
  ) : null
}
