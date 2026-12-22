import { ImgIcon } from '@genshin-optimizer/common/ui'
import { valueString } from '@genshin-optimizer/common/util'
import { discDefIcon } from '@genshin-optimizer/zzz/assets/discs'
import { wengineAsset } from '@genshin-optimizer/zzz/assets/wengines'
import { allDiscSlotKeys, type DiscSetKey } from '@genshin-optimizer/zzz/consts'
import type { GeneratedBuild } from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  type useDiscs,
  type useWengine,
} from '@genshin-optimizer/zzz/db-ui'
import { DiscSetName } from '@genshin-optimizer/zzz/ui/disc'
import { WengineName } from '@genshin-optimizer/zzz/ui/wengine'
import { Box, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'

/** The result that the other rows are compared with, instead of equipped gear. */
export type PinnedBuild = { build: GeneratedBuild; number: number }

export type BuildSummaryProps = {
  build: GeneratedBuild
  index: number
  score: string
  valueLabel: string
  tied: boolean
  /** The equipped build's value, while the results still apply to it. */
  baseValue?: number
  best: GeneratedBuild
  pinned?: PinnedBuild
}

type BuildEquipment = {
  discs: ReturnType<typeof useDiscs>
  wengine: ReturnType<typeof useWengine>
}

export function BuildSummary({
  discs,
  wengine,
  build,
  index,
  score,
  valueLabel,
  tied,
  baseValue,
  best,
  pinned,
}: BuildSummaryProps & BuildEquipment) {
  const { t } = useTranslation('page_optimize')
  const title = t('buildNumber', { number: index + 1 })
  return (
    <Box
      role="group"
      aria-label={title}
      sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
    >
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          columnGap: 1.5,
          alignItems: 'baseline',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <Typography>
          {title}: {valueLabel} <strong>{score}</strong>
        </Typography>
        {pinned ? (
          pinned.build !== build && (
            <Comparison
              value={build.value}
              base={pinned.build.value}
              label={t('vsBuild', { number: pinned.number })}
            />
          )
        ) : (
          <>
            {baseValue !== undefined && Number.isFinite(baseValue) && (
              <Comparison
                value={build.value}
                base={baseValue}
                label={t('vsEquipped', { score: valueString(baseValue) })}
              />
            )}
            {build !== best && !tied && (
              <Comparison
                value={build.value}
                base={best.value}
                label={t('vsBuild', { number: 1 })}
                muted
              />
            )}
          </>
        )}
        {tied && (
          <Typography variant="body2" color="text.secondary">
            {t('displayedTie')}
          </Typography>
        )}
      </Box>
      <EquipmentSummary
        discs={discs}
        wengine={wengine}
        build={build}
        tied={tied}
        pinned={pinned}
      />
    </Box>
  )
}

/** "+12.3%", or nothing if the change rounds to zero. */
export function changeText(value: number, base: number) {
  const change = base === 0 ? undefined : (value - base) / base
  if (
    change === undefined ||
    !Number.isFinite(change) ||
    Math.round(change * 1000) === 0
  )
    return undefined
  return `${change > 0 ? '+' : ''}${valueString(change, '%', 1)}`
}

function Comparison({
  value,
  base,
  label,
  muted = false,
}: {
  value: number
  base: number
  label: string
  /** Every row but the first is below build 1, so red would only be noise. */
  muted?: boolean
}) {
  const change = changeText(value, base)
  const color = value > base ? 'success.light' : 'error.light'
  return (
    <Typography variant="body2" color={muted ? 'text.secondary' : undefined}>
      {base !== 0 && (
        <Box component="strong" sx={change && !muted ? { color } : undefined}>
          {change ?? valueString(0, '%', 1)}{' '}
        </Box>
      )}
      {label}
    </Typography>
  )
}

const itemSx = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 0.5,
} as const

function EquipmentSummary({
  discs,
  wengine,
  build,
  tied,
  pinned,
}: {
  build: GeneratedBuild
  tied: boolean
  pinned?: PinnedBuild
} & BuildEquipment) {
  const { t } = useTranslation('page_optimize')
  const character = useCharacterContext()!
  const base = pinned?.build ?? {
    discIds: character.equippedDiscs,
    wengineId: character.equippedWengine,
  }
  const changedSlots = allDiscSlotKeys.filter(
    (slot) => build.discIds[slot] !== base.discIds[slot]
  )
  const sets = new Map<DiscSetKey, string[]>()
  for (const disc of Object.values(discs)) {
    if (!disc) continue
    const slots = sets.get(disc.setKey)
    if (slots) slots.push(disc.slotKey)
    else sets.set(disc.setKey, [disc.slotKey])
  }
  return (
    <Typography
      variant="body2"
      component="div"
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 2,
        rowGap: 0.25,
      }}
    >
      {wengine && (
        <Box component="span" sx={itemSx}>
          <ImgIcon size={1.75} src={wengineAsset(wengine.key, 'icon')} />
          <span>
            {t(wengine.id === base.wengineId ? 'wengine' : 'wengineChanged')}:{' '}
            <WengineName wKey={wengine.key} />
          </span>
        </Box>
      )}
      {[...sets].map(([key, slots]) => (
        <Box component="span" key={key} sx={itemSx}>
          <ImgIcon size={1.75} src={discDefIcon(key)} />
          <span>
            <strong>{slots.length}×</strong> <DiscSetName setKey={key} />
            {tied && (
              <Box component="span" sx={{ color: 'text.secondary' }}>
                {' '}
                (
                {t('setSlots', {
                  count: slots.length,
                  slots: slots.join(', '),
                })}
                )
              </Box>
            )}
          </span>
        </Box>
      ))}
      {pinned?.build !== build && (
        <span>
          {changedSlots.length
            ? t('changedSlots', { slots: changedSlots.join(', ') })
            : t('unchangedSlots')}
        </span>
      )}
    </Typography>
  )
}
