import {
  getUnitStr,
  statKeyToFixed,
  toPercent,
} from '@genshin-optimizer/common/util'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import type { DiscRarityKey } from '@genshin-optimizer/zzz/consts'
import {
  getDiscMainStatVal,
  getDiscSubStatBaseVal,
  rarityColor,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext, useDisc } from '@genshin-optimizer/zzz/db-ui'
import { StatIcon } from '@genshin-optimizer/zzz/svgicons'
import type { ISubstat } from '@genshin-optimizer/zzz/zood'
import { styled } from '@mui/material'
import { memo } from 'react'
import { StatDisplay } from '../Character/StatDisplay'
import { InventoryActions } from '../Components/InventoryActions'
import { ZCard } from '../Components/ZCard'
import { DiscSetTooltipContent } from '../GameTooltip/DiscSetTooltip'
import { DeferredGameTooltip } from '../GameTooltip/GameTooltip'
import type { DiscInventoryLabels } from './DiscTrans'

export const DISC_ROW_CARD_HEIGHT_PX = 156

const Card = styled(ZCard, { shouldForwardProp: (key) => key !== 'rarity' })<{
  rarity: DiscRarityKey
}>(({ theme, rarity }) => ({
  height: DISC_ROW_CARD_HEIGHT_PX,
  padding: 8,
  display: 'grid',
  gridTemplateColumns: '80px minmax(0, 1fr)',
  gridTemplateRows: 'auto 1fr',
  gap: '6px 10px',
  '& .art': {
    position: 'relative',
    width: 80,
    height: 80,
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
  '& .details': { display: 'flex', flexDirection: 'column', minWidth: 0 },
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
    gridColumn: '1 / 3',
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '2px 16px',
    alignContent: 'end',
    fontWeight: 500,
    fontVariantNumeric: 'tabular-nums',
  },
  '& .substats > div': {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  '& .substats svg': { marginRight: 'auto' },
  '& .upgrades': {
    width: 22,
    flexShrink: 0,
    color: theme.palette.warning.main,
  },
}))

export const DiscRowCard = memo(function DiscRowCard({
  discId,
  onEdit,
  labels,
}: {
  discId: string
  onEdit?: (id: string) => void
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
        <img alt="" src={discDefIcon(setKey)} loading="lazy" decoding="async" />
        <span className="level">{level}</span>
      </div>
      <div className="details">
        <DeferredGameTooltip
          className="name"
          title={<DiscSetTooltipContent setKey={setKey} />}
        >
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
        <InventoryActions
          location={location}
          locationLabel={`${labels.location} ${slot}`}
          setLocation={(location) => database.discs.set(discId, { location })}
          lock={disc.lock}
          onLockToggle={() =>
            database.discs.set(discId, ({ lock }) => ({ lock: !lock }))
          }
          onEdit={onEdit && (() => onEdit(discId))}
          labels={labels}
        />
      </div>
      <div className="substats">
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
      </div>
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
    <div title={statKeyTextMap[key] ?? key}>
      <StatIcon statKey={key} iconProps={{ fontSize: 'inherit' }} />
      <span>
        {displayValue}
        {getUnitStr(key)}
      </span>
      <span className="upgrades">{upgrades > 1 && `+${upgrades - 1}`}</span>
    </div>
  )
}
