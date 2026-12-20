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
import { useDatabaseContext, useDisc } from '@genshin-optimizer/zzz/db-ui'
import type { ISubstat } from '@genshin-optimizer/zzz/zood'
import { styled } from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import { memo } from 'react'
import { StatDisplay } from '../Character/StatDisplay'
import { InventoryActions } from '../Components/InventoryActions'
import { ZCard } from '../Components/ZCard'
import { DiscSetTooltipContent } from '../GameTooltip/DiscSetTooltip'
import { DeferredGameTooltip } from '../GameTooltip/GameTooltip'
import type { DiscInventoryLabels } from './DiscTrans'

export const DISC_ROW_CARD_HEIGHT_PX = 176

const Card = styled(ZCard, { shouldForwardProp: (key) => key !== 'rarity' })<{
  rarity: DiscRarityKey
}>(({ theme, rarity }) => ({
  height: DISC_ROW_CARD_HEIGHT_PX,
  padding: 8,
  display: 'grid',
  gridTemplateColumns: '56px minmax(0, 1fr)',
  gridTemplateRows: '56px 1fr auto',
  gap: '6px 8px',
  '& .art': {
    position: 'relative',
    width: 56,
    height: 56,
    borderRadius: '50%',
    border: `3px solid ${theme.palette[rarityColor[rarity]].main}`,
    overflow: 'hidden',
  },
  '& .art img': { width: '100%', height: '100%', display: 'block' },
  '& .level': {
    position: 'absolute',
    left: '50%',
    bottom: 2,
    transform: 'translateX(-50%)',
    padding: '0 8px',
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.85)',
    fontSize: 12,
    fontWeight: 700,
    lineHeight: '18px',
  },
  '& .details': {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    justifyContent: 'center',
  },
  '& .name, & .main': {
    ...theme.typography.subtitle2,
    display: 'flex',
    alignItems: 'baseline',
    gap: 6,
    fontWeight: 'bold',
  },
  '& .name': {
    background: 'none',
    color: 'inherit',
    padding: 0,
    border: 0,
    cursor: 'help',
  },
  '& .name > span, & .main > span:first-of-type': {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  '& .name small': {
    ...theme.typography.caption,
    color: theme.palette.text.secondary,
    flexShrink: 0,
    marginLeft: 'auto',
  },
  '& .rank': {
    color: theme.palette[rarityColor[rarity]].main,
    flexShrink: 0,
  },
  '& .main': {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    fontVariantNumeric: 'tabular-nums',
    color: theme.palette[rarityColor[rarity]].main,
  },
  '& .substats': {
    ...theme.typography.body2,
    margin: 0,
    gridColumn: '1 / -1',
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: 16,
    alignContent: 'start',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
  },
  '& .substats > div': {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    minWidth: 0,
  },
  '& dt': {
    ...theme.typography.caption,
    color: theme.palette.text.secondary,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  '& dd': { margin: 0, marginLeft: 'auto', whiteSpace: 'nowrap' },
  '& .upgrades': {
    marginLeft: 4,
    fontSize: 12,
    color: theme.palette.warning.main,
  },
}))

export const DiscRowCard = memo(function DiscRowCard({
  discId,
  imagePriority,
  onEdit,
  onMove,
  labels,
}: {
  discId: string
  imagePriority?: 'high' | 'auto'
  onEdit?: ((id: string) => void) | undefined
  onMove: (discId: string, location: LocationKey) => void
  labels: DiscInventoryLabels
}) {
  const { database } = useDatabaseContext()
  const disc = useDisc(discId)
  if (!disc) return null
  const { slotKey, setKey, rarity, level, mainStatKey, substats, location } =
    disc
  const slot = labels.slots[slotKey]
  return (
    <Card bgt="dark" rarity={rarity}>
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
        <DeferredGameTooltip
          className="name"
          title={<DiscSetTooltipContent setKey={setKey} />}
        >
          <strong className="rank">
            <span style={visuallyHidden}>{labels.rank} </span>
            {rarity}
          </strong>
          <span>{labels.names[setKey]}</span>
          <small>{slot}</small>
        </DeferredGameTooltip>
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
        discId={discId}
        discSlotKey={slotKey}
        location={location}
        locationLabel={`${labels.location} ${slot}`}
        setLocation={(location) => onMove(discId, location)}
        lock={disc.lock}
        onLockToggle={() => database.discs.set(discId, { lock: !disc.lock })}
        onEdit={onEdit && (() => onEdit(discId))}
        labels={labels}
      />
    </Card>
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
