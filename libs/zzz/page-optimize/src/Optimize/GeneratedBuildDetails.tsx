import { getUnitStr, valueString } from '@genshin-optimizer/common/util'
import type { Calculator } from '@genshin-optimizer/game-opt/engine'
import type { CompareBuild } from '@genshin-optimizer/game-opt/sheet-ui'
import { CompareCalcContext } from '@genshin-optimizer/game-opt/sheet-ui'
import type { BuildGear } from '@genshin-optimizer/zzz/db'
import {
  BuildCalcProvider,
  CharStatsDisplay,
  dimReadForDisplay,
  listsFormula,
  TagTitle,
  useResolvedOptTarget,
  useZzzCalcContext,
} from '@genshin-optimizer/zzz/formula-ui'
import { EquipGrid } from '@genshin-optimizer/zzz/ui/character'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { Box, Button, Stack, Typography } from '@mui/material'
import { memo, startTransition, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PinnedBuild } from './BuildSummary'

type DetailsProps = {
  build: BuildGear
  title: string
  /** The title as it reads within a sentence. */
  name: string
  /** Compare with this build instead of the equipped one. */
  pinned?: PinnedBuild
}

export function GeneratedBuildDetails(props: DetailsProps) {
  const { pinned } = props
  if (!pinned) return <BuildComparison {...props} />
  return (
    <BuildCalcProvider
      discIds={pinned.build.discIds}
      wengineId={pinned.build.wengineId}
    >
      <BuildComparison {...props} />
    </BuildCalcProvider>
  )
}

/** Shows a build against the calculator around it. */
const BuildComparison = memo(function BuildComparison({
  build,
  title,
  name,
  pinned,
}: DetailsProps) {
  const { t } = useTranslation('page_optimize')
  const equipped = useZzzCalcContext()
  const baseName = pinned?.title ?? t('currentlyEquippedBuild')
  const [showSheet, setShowSheet] = useState(false)
  const compare = useMemo(
    (): CompareBuild | null =>
      equipped
        ? {
            calc: equipped as Calculator,
            name: baseName,
            currentName: title,
            has: (tag) => listsFormula(equipped, tag),
          }
        : null,
    [equipped, baseName, title]
  )
  return (
    <BuildCalcProvider discIds={build.discIds} wengineId={build.wengineId}>
      <Stack spacing={1} sx={{ overflowWrap: 'anywhere' }}>
        <ChangedStats equipped={equipped} pinned={pinned?.name} />
        <Button
          variant="outlined"
          aria-label={t('buildCalculationSheet', { name })}
          aria-expanded={showSheet}
          endIcon={showSheet ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          onClick={() => startTransition(() => setShowSheet((shown) => !shown))}
          sx={{ alignSelf: 'flex-start', minHeight: 44 }}
        >
          {t('fullCalculationSheet')}
        </Button>
        {showSheet && (
          <CompareCalcContext.Provider value={compare}>
            <CharStatsDisplay />
          </CompareCalcContext.Provider>
        )}
        <EquipGrid discIds={build.discIds} wengineId={build.wengineId} />
      </Stack>
    </BuildCalcProvider>
  )
})

const ChangedStats = memo(function ChangedStats({
  equipped,
  pinned,
}: {
  equipped: ReturnType<typeof useZzzCalcContext>
  /** The name of the build that `equipped` is, if it isn't the equipped one. */
  pinned?: string
}) {
  const { t } = useTranslation('page_optimize')
  const titleId = useId()
  const calc = useZzzCalcContext()
  // Only the full sheet needs build-specific skill and W-Engine listings.
  const { ref, statRows } = useResolvedOptTarget()
  if (!equipped || !calc) return null

  const changes = statRows.flatMap((row) => {
    const stat = dimReadForDisplay(row, 'final', ref)
    if (!stat) return []
    const unit = getUnitStr(stat.tag.q ?? '')
    const before = valueString(equipped.compute(stat.read).val, unit)
    const after = valueString(calc.compute(stat.read).val, unit)
    return before === after ? [] : [{ tag: stat.tag, before, after }]
  })
  if (!changes.length)
    return (
      <Typography>
        {pinned
          ? t('noStatChangesVsBuild', { name: pinned })
          : t('noStatChanges')}
      </Typography>
    )
  return (
    <Box>
      <Typography id={titleId} component="p" variant="subtitle2">
        {pinned
          ? t('changedStatsVsBuild', { name: pinned })
          : t('changedStats')}
      </Typography>
      <Box
        component="ul"
        aria-labelledby={titleId}
        sx={{
          m: 0,
          p: 0,
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(min(100%, 18rem), 1fr))',
          columnGap: 2,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {changes.map(({ tag, before, after }) => (
          <Typography
            key={tag.q}
            component="li"
            variant="body2"
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              columnGap: 1,
              py: 0.5,
            }}
          >
            <TagTitle tag={tag} />
            <span>
              {before} → <strong>{after}</strong>
            </span>
          </Typography>
        ))}
      </Box>
    </Box>
  )
})
