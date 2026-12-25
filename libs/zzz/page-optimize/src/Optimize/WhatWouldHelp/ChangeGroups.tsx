import { type Unit, valueString } from '@genshin-optimizer/common/util'
import type {
  SetupChange,
  TriedChange,
} from '@genshin-optimizer/zzz/formula-ui/upgrades'
import { isBetter, relativeGain } from '@genshin-optimizer/zzz/solver'
import { Box, Typography } from '@mui/material'
import { type ReactNode, useId } from 'react'
import { useTranslation } from 'react-i18next'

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
    change: SetupChange
  }[]
}

type Results = ReadonlyMap<SetupChange, TriedChange>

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
  const tried = rows.map((row) => ({ ...row, result: results.get(row.change) }))
  if (tried.every(({ result }) => result))
    tried.sort((a, b) => sortValue(b.result!) - sortValue(a.result!))
  return (
    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
      <Typography id={titleId} component="h3" sx={{ fontWeight: 700 }}>
        {title}
      </Typography>
      {notes && (
        <Typography component="div" variant="body2" color="text.secondary">
          {notes}
        </Typography>
      )}
      <Box
        component="ul"
        aria-labelledby={titleId}
        sx={{ listStyle: 'none', m: 0, mt: 0.5, p: 0 }}
      >
        {tried.map(({ id, label, notes, result }) => (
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
              {result ? <Gain result={result} unit={unit} /> : <span>…</span>}
            </Box>
            {notes && (
              <Typography
                component="div"
                variant="body2"
                color="text.secondary"
              >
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
function sortValue({ value, current = 0 }: TriedChange) {
  if (value === undefined) return Number.NEGATIVE_INFINITY
  return isBetter(value, current) || isBetter(current, value) ? value : current
}

/** What a change adds to the target, or takes from it. */
export function Gain({
  result: { value, current = 0 },
  unit,
}: {
  result: Pick<TriedChange, 'value' | 'current'>
  /** Of the target's value */
  unit: Unit
}) {
  const { t } = useTranslation('whatWouldHelp')
  const known = value !== undefined && Number.isFinite(value - current)
  const better = known && isBetter(value, current)
  const worse = known && isBetter(current, value)
  return (
    <Box
      component="strong"
      sx={{
        flexShrink: 0,
        fontVariantNumeric: 'tabular-nums',
        color: better ? 'success.light' : worse ? 'error.light' : undefined,
      }}
    >
      {!known
        ? t('row.unavailable')
        : better || worse
          ? gainText(value, current, unit)
          : t('row.noGain')}
    </Box>
  )
}

/** As a part of the current value, or in full if that is 0. */
function gainText(value: number, current: number, unit: Unit) {
  const gain = relativeGain(value, current)
  const text = current ? valueString(gain, '%', 1) : valueString(gain, unit)
  // A small change isn't none.
  if (current && !Number.parseFloat(text)) return gain > 0 ? '<0.1%' : '>-0.1%'
  return gain > 0 ? `+${text}` : text
}
