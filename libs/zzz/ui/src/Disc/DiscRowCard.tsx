import { BootstrapTooltip, ColorText } from '@genshin-optimizer/common/ui'
import {
  getUnitStr,
  statKeyToFixed,
  toPercent,
} from '@genshin-optimizer/common/util'
import { discDefIcon } from '@genshin-optimizer/zzz/assets'
import type { DiscRarityKey, LocationKey } from '@genshin-optimizer/zzz/consts'
import {
  getDiscMainStatVal,
  getDiscSubStatBaseVal,
  rarityColor,
  statKeyTextMap,
} from '@genshin-optimizer/zzz/consts'
import { useDatabaseContext, useDisc } from '@genshin-optimizer/zzz/db-ui'
import { StatIcon } from '@genshin-optimizer/zzz/svgicons'
import type { ISubstat } from '@genshin-optimizer/zzz/zood'
import EditIcon from '@mui/icons-material/Edit'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import { Box, IconButton, Skeleton, Typography } from '@mui/material'
import { memo, Suspense, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { StatDisplay } from '../Character'
import { LocationAutocomplete } from '../Character/LocationAutocomplete'
import { ZCard } from '../Components'
import { DiscSet2p, DiscSet4p, DiscSetName } from './DiscTrans'

export const DISC_ROW_CARD_HEIGHT_PX = 156

/**
 * Compact horizontal disc card for the inventory grid.
 * Keeps the actions of the full card (equip, lock, edit) at about a third of its height.
 */
export const DiscRowCard = memo(function DiscRowCard({
  discId,
  onEdit,
}: {
  key: string //remount when id changes
  discId: string
  onEdit?: (id: string) => void
}) {
  const { t } = useTranslation(['disc', 'ui'])
  const { database } = useDatabaseContext()
  const disc = useDisc(discId)
  const onEditCB = useCallback(() => onEdit?.(discId), [discId, onEdit])
  const setLocation = useCallback(
    (location: LocationKey) => database.discs.set(discId, { location }),
    [database.discs, discId]
  )
  const onLockToggle = useCallback(
    () => database.discs.set(discId, ({ lock }) => ({ lock: !lock })),
    [database.discs, discId]
  )
  if (!disc) return null
  const { slotKey, setKey, rarity, level, mainStatKey, substats, location } =
    disc
  return (
    <Suspense
      fallback={
        <Skeleton
          variant="rectangular"
          sx={{ width: '100%', height: DISC_ROW_CARD_HEIGHT_PX }}
        />
      }
    >
      <ZCard
        bgt="dark"
        sx={{
          height: DISC_ROW_CARD_HEIGHT_PX,
          p: 1,
          display: 'grid',
          gridTemplateColumns: '80px minmax(0, 1fr)',
          gridTemplateRows: 'auto 1fr',
          columnGap: 1.25,
          rowGap: 0.75,
        }}
      >
        {/* Disc art with level */}
        <Box
          sx={(theme) => ({
            position: 'relative',
            width: 80,
            height: 80,
            borderRadius: '50%',
            border: `3px solid ${theme.palette[rarityColor[rarity]].main}`,
            overflow: 'hidden',
          })}
        >
          <Box
            component="img"
            loading="lazy"
            decoding="async"
            alt=""
            src={discDefIcon(setKey)}
            sx={{ width: '100%', height: '100%', display: 'block' }}
          />
          <Typography
            component="span"
            sx={{
              position: 'absolute',
              left: '50%',
              bottom: 2,
              transform: 'translateX(-50%)',
              px: 1,
              borderRadius: 999,
              bgcolor: 'rgba(0,0,0,0.85)',
              fontSize: 12,
              fontWeight: 700,
              lineHeight: '18px',
            }}
          >
            {level}
          </Typography>
        </Box>

        {/* Name, main stat, actions */}
        <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <BootstrapTooltip
            placement="top"
            title={
              <Box>
                <Typography>
                  2-Piece Set: <DiscSet2p setKey={setKey} />
                </Typography>
                <Typography>
                  4-Piece Set: <DiscSet4p setKey={setKey} />
                </Typography>
              </Box>
            }
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'baseline',
                gap: 0.75,
                minWidth: 0,
              }}
            >
              <Typography
                noWrap
                variant="subtitle2"
                sx={{ fontWeight: 'bold', minWidth: 0 }}
              >
                <DiscSetName setKey={setKey} />
              </Typography>
              <Typography
                variant="caption"
                sx={{ color: 'text.secondary', flexShrink: 0 }}
              >
                {t('disc:slotName', { slotKey })}
              </Typography>
            </Box>
          </BootstrapTooltip>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              color: `${rarityColor[rarity]}.main`,
            }}
          >
            <Typography
              variant="subtitle2"
              noWrap
              sx={{
                display: 'flex',
                alignItems: 'center',
                flexGrow: 1,
                fontWeight: 'bold',
                minWidth: 0,
              }}
            >
              <StatDisplay statKey={mainStatKey} />
            </Typography>
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 'bold', fontVariantNumeric: 'tabular-nums' }}
            >
              {toPercent(
                getDiscMainStatVal(rarity, mainStatKey, level),
                mainStatKey
              ).toFixed(statKeyToFixed(mainStatKey))}
              {getUnitStr(mainStatKey)}
            </Typography>
          </Box>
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
                aria-label={`${t('disc:filterLocation.location')} ${t('disc:slotName', { slotKey })}`}
                size="small"
                locKey={location}
                setLocKey={setLocation}
              />
            </Box>
            <BootstrapTooltip
              title={t(disc.lock ? 'ui:locked' : 'ui:unlocked')}
              placement="top"
            >
              <IconButton
                size="small"
                onClick={onLockToggle}
                aria-label={t(disc.lock ? 'ui:locked' : 'ui:unlocked')}
                aria-pressed={disc.lock}
                color={disc.lock ? 'warning' : 'default'}
              >
                {disc.lock ? (
                  <LockIcon fontSize="small" />
                ) : (
                  <LockOpenIcon fontSize="small" />
                )}
              </IconButton>
            </BootstrapTooltip>
            {!!onEdit && (
              <BootstrapTooltip title={t('disc:edit')} placement="top">
                <IconButton
                  size="small"
                  onClick={onEditCB}
                  aria-label={t('disc:edit')}
                >
                  <EditIcon fontSize="small" />
                </IconButton>
              </BootstrapTooltip>
            )}
          </Box>
        </Box>

        {/* Substats */}
        <Box
          sx={{
            gridColumn: '1 / 3',
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            columnGap: 2,
            rowGap: 0.25,
            alignContent: 'end',
          }}
        >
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
        </Box>
      </ZCard>
    </Suspense>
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
    <Typography
      variant="body2"
      title={statKeyTextMap[key] ?? key}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        fontWeight: 500,
        fontVariantNumeric: 'tabular-nums',
        minWidth: 0,
      }}
    >
      <StatIcon statKey={key} iconProps={{ fontSize: 'inherit' }} />
      <Box component="span" sx={{ flexGrow: 1 }} />
      <span>
        {displayValue}
        {getUnitStr(key)}
      </span>
      <Box
        component="span"
        sx={{ width: 22, textAlign: 'left', flexShrink: 0 }}
      >
        {upgrades > 1 && <ColorText color="warning">+{upgrades - 1}</ColorText>}
      </Box>
    </Typography>
  )
}
