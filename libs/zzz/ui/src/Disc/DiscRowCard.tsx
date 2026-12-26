import {
  getUnitStr,
  statKeyToFixed,
  toPercent,
} from '@genshin-optimizer/common/util'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscRarityKey, LocationKey } from '@genshin-optimizer/zzz/consts'
import {
  getDiscMainStatVal,
  getDiscSubStatBaseVal,
  rarityColor,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext, useDisc } from '@genshin-optimizer/zzz/db-ui'
import type { ISubstat } from '@genshin-optimizer/zzz/schema'
import { visuallyHidden } from '@mui/utils'
import { memo } from 'react'
import { StatDisplay } from '../Character/StatDisplay'
import { InventoryActions } from '../Components/InventoryActions'
import { DiscSetTooltipContent } from '../GameTooltip/DiscSetTooltip'
import type { DiscInventoryLabels } from './DiscTrans'

export { DISC_ROW_CARD_HEIGHT_PX } from '../Components/InventoryStyles'

export const DiscRowCard = memo(function DiscRowCard({
  disc,
  imagePriority,
  locked,
  onEdit,
  onMove,
  labels,
  selected = false,
  onSelect,
}: {
  disc: ICachedDisc
  locked: boolean
  imagePriority?: 'high' | 'auto'
  onEdit?: ((id: string) => void) | undefined
  onMove: (discId: string, location: LocationKey) => void
  labels: DiscInventoryLabels
  selected?: boolean
  /** Shows a checkbox to select the disc */
  onSelect?: ((id: string, selected: boolean) => void) | undefined
}) {
  const { database } = useDatabaseContext()
  const discId = disc.id
  const { slotKey, setKey, rarity, level, mainStatKey, substats, location } =
    disc
  const slot = labels.slots[slotKey]
  return (
    <div
      className={`inventory-card disc-row ${rarityColor[rarity]}${selected ? ' selected' : ''}`}
    >
      <div className="art">
        <img
          alt=""
          src={discDefIcon(setKey)}
          loading={imagePriority ? 'eager' : 'lazy'}
          fetchPriority={imagePriority}
          decoding="async"
        />
        <span className="level">
          <span style={visuallyHidden}>{labels.level} </span>
          {level}
        </span>
      </div>
      <div className="details">
        <button type="button" className="name" data-inventory-tooltip={discId}>
          <strong className="rank">
            <span style={visuallyHidden}>{labels.rank} </span>
            {rarity}
          </strong>
          <span>{labels.names[setKey]}</span>
          <small>{slot}</small>
        </button>
        <div className="main">
          <StatDisplay statKey={mainStatKey} />
          <span>
            {toPercent(
              getDiscMainStatVal(rarity, mainStatKey, level),
              mainStatKey
            ).toFixed(statKeyToFixed(mainStatKey))}
            {getUnitStr(mainStatKey)}
          </span>
        </div>
      </div>
      <dl className="substats">
        {substats.map(
          (substat) =>
            substat.key && (
              <SubstatCell
                key={substat.key}
                substat={substat}
                rarity={rarity}
              />
            )
        )}
      </dl>
      <InventoryActions
        inventoryLocked={locked}
        discId={discId}
        discSlotKey={slotKey}
        location={location}
        locationLabel={`${labels.location} ${slot}`}
        setLocation={(location) => onMove(discId, location)}
        lock={disc.lock}
        onLockToggle={() => database.discs.set(discId, { lock: !disc.lock })}
        onEdit={onEdit && (() => onEdit(discId))}
        labels={labels}
      >
        {onSelect && (
          <label className="select">
            <input
              type="checkbox"
              aria-label={`${labels.select} ${labels.names[setKey]} ${slot}, ${labels.level} ${level}`}
              checked={selected}
              onChange={(event) => onSelect(discId, event.target.checked)}
            />
          </label>
        )}
      </InventoryActions>
    </div>
  )
})

function SubstatCell({
  substat,
  rarity,
}: {
  substat: ISubstat
  rarity: DiscRarityKey
}) {
  const { key, upgrades } = substat
  if (!upgrades || !key) return null
  const displayValue = toPercent(
    getDiscSubStatBaseVal(key, rarity) * upgrades,
    key
  ).toFixed(statKeyToFixed(key))

  return (
    <div>
      <dt title={statKeyTextMap[key]}>{statKeyTextMap[key] ?? key}</dt>
      <dd>
        {displayValue}
        {getUnitStr(key)}
        {upgrades > 1 && <span className="upgrades">+{upgrades - 1}</span>}
      </dd>
    </div>
  )
}

export function DiscRowTooltip({ id }: { id: string }) {
  const item = useDisc(id)
  return item ? <DiscSetTooltipContent setKey={item.setKey} /> : null
}
