import type { Unit } from '@genshin-optimizer/common/util'
import {
  Gain,
  type TrialChange,
  type TrialResult,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { isBetter } from '@genshin-optimizer/zzz/solver'
import { Box, Typography } from '@mui/material'
import { type ReactNode, useId } from 'react'
import { Translation, useTranslation } from 'react-i18next'

/** Changes of one kind, which are ranked against each other */
export type ChangeGroup = {
  id: string
  title: ReactNode
  /** What they are compared with, or what is left out. Rendered in a block. */
  notes?: ReactNode
  rows: {
    id: string
    label: ReactNode
    /** Below the row. Rendered in a block. */
    notes?: ReactNode
    change: TrialChange
  }[]
}

// Translate at render time. Rebuilding the groups on a language change
// would create new trial inputs and discard results already calculated.
export function changeText(
  key: string,
  values: Record<string, string | number> = {}
) {
  return (
    <Translation ns={['whatWouldHelp', 'page_characters', 'ui']}>
      {(t) => t(key, values)}
    </Translation>
  )
}

type Results = ReadonlyMap<TrialChange, TrialResult>

/**
 * Lists each group by gain. Until a group has all of its results, its rows stay
 * in their own order, so that they don't jump.
 */
export function ChangeGroups({
  groups,
  results,
  unit,
}: {
  groups: readonly ChangeGroup[]
  results: Results
  /** Of the target's value */
  unit: Unit
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        alignItems: 'start',
        gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 17rem), 1fr))',
      }}
    >
      {groups.map((group) => (
        <Group key={group.id} group={group} results={results} unit={unit} />
      ))}
    </Box>
  )
}

function Group({
  group: { title, notes, rows },
  results,
  unit,
}: {
  group: ChangeGroup
  results: Results
  unit: Unit
}) {
  const titleId = useId()
  const list = rows.map((row) => ({ ...row, result: results.get(row.change) }))
  if (list.every(({ result }) => result))
    list.sort((a, b) => sortValue(b.result!) - sortValue(a.result!))
  return (
    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
      <Typography id={titleId} component="h3" sx={{ fontWeight: 700 }}>
        {title}
      </Typography>
      {notes && (
        <Typography component="div" variant="body2" color="textSecondary">
          {notes}
        </Typography>
      )}
      <Box
        component="ul"
        aria-labelledby={titleId}
        sx={{ listStyle: 'none', m: 0, mt: 0.5, p: 0 }}
      >
        {list.map(({ id, label, notes, result }) => (
          <Box
            key={id}
            component="li"
            sx={{ borderTop: 1, borderColor: 'divider', py: 0.5 }}
          >
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                columnGap: 1,
              }}
            >
              <Box component="span" sx={{ minWidth: 0 }}>
                {label}
              </Box>
              {result ? (
                <ResultGain result={result} unit={unit} />
              ) : (
                <span>…</span>
              )}
            </Box>
            {notes && (
              <Typography component="div" variant="body2" color="textSecondary">
                {notes}
              </Typography>
            )}
          </Box>
        ))}
      </Box>
    </Box>
  )
}

/** Differences that are only rounding don't change the order. */
function sortValue({ value, current = 0 }: TrialResult) {
  if (value === undefined) return Number.NEGATIVE_INFINITY
  return isBetter(value, current) || isBetter(current, value) ? value : current
}

/** What a change adds to the target, or takes from it. */
export function ResultGain({
  result: { value, current = 0 },
  unit,
}: {
  result: Pick<TrialResult, 'value' | 'current'>
  /** Of the target's value */
  unit: Unit
}) {
  const { t } = useTranslation('whatWouldHelp')
  return (
    <Box
      component="strong"
      sx={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}
    >
      {value === undefined || !Number.isFinite(value - current) ? (
        t('row.unavailable')
      ) : (
        <Gain
          value={value}
          current={current}
          unit={unit}
          none={t('row.noGain')}
        />
      )}
    </Box>
  )
}
