import { valueString } from '@genshin-optimizer/common/util'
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

export type BuildSummaryProps = {
  build: GeneratedBuild
  index: number
  score: string
  previous?: { target: string; metric: string; time: string; stat: boolean }
  comparison?: { baseValue?: number; valueLabel: string; tied: boolean }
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
  previous,
  comparison,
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
        {previous && (
          <Typography variant="body2" sx={{ fontWeight: 'bold' }}>
            {t('previousBuild')}
          </Typography>
        )}
        <Typography>
          {title}: {comparison?.valueLabel ?? previous?.metric}{' '}
          {previous?.stat && `${previous.target} `}
          <strong>{score}</strong>
        </Typography>
        {previous && (
          <Typography variant="body2" color="text.secondary">
            {!previous.stat && `${previous.target} · `}
            {previous.time}
          </Typography>
        )}
        {comparison && (
          <EquippedComparison value={build.value} base={comparison.baseValue} />
        )}
        {comparison?.tied && (
          <Typography variant="body2" color="text.secondary">
            {t('displayedTie')}
          </Typography>
        )}
      </Box>
      {comparison && (
        <EquipmentSummary
          discs={discs}
          wengine={wengine}
          build={build}
          tied={comparison.tied}
        />
      )}
    </Box>
  )
}

function EquippedComparison({ value, base }: { value: number; base?: number }) {
  const { t } = useTranslation('page_optimize')
  if (base === undefined || !Number.isFinite(base)) return null
  const change = base === 0 ? undefined : (value - base) / base
  return (
    <Typography variant="body2">
      {change !== undefined &&
        Number.isFinite(change) &&
        Math.round(change * 1000) !== 0 && (
          <Box
            component="strong"
            sx={{ color: change > 0 ? 'success.light' : 'error.light' }}
          >
            {change > 0 ? '+' : ''}
            {valueString(change, '%', 1)}{' '}
          </Box>
        )}
      {t('vsEquipped', { score: valueString(base) })}
    </Typography>
  )
}

function EquipmentSummary({
  discs,
  wengine,
  build,
  tied,
}: {
  build: GeneratedBuild
  tied: boolean
} & BuildEquipment) {
  const { t } = useTranslation('page_optimize')
  const character = useCharacterContext()!
  const changedSlots = allDiscSlotKeys.filter(
    (slot) => build.discIds[slot] !== character.equippedDiscs[slot]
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
      sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.25 }}
    >
      {wengine && (
        <span>
          {t(
            wengine.id === character.equippedWengine
              ? 'wengine'
              : 'wengineChanged'
          )}
          : <WengineName wKey={wengine.key} />
        </span>
      )}
      {[...sets].map(([key, slots]) => (
        <span key={key}>
          <strong>{slots.length}×</strong> <DiscSetName setKey={key} />
          {tied && (
            <Box component="span" sx={{ color: 'text.secondary' }}>
              {' '}
              ({t('setSlots', { count: slots.length, slots: slots.join(', ') })}
              )
            </Box>
          )}
        </span>
      ))}
      <span>
        {changedSlots.length
          ? t('changedSlots', { slots: changedSlots.join(', ') })
          : t('unchangedSlots')}
      </span>
    </Typography>
  )
}
