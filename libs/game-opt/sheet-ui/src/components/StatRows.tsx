import type { Trace } from '@genshin-optimizer/game-opt/engine'
import { statBreakdown } from '@genshin-optimizer/game-opt/engine'
import { CalcContext } from '@genshin-optimizer/game-opt/formula-ui'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import type { Theme } from '@mui/material'
import { Box, ButtonBase } from '@mui/material'
import type { ReactNode } from 'react'
import { useContext, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { StatSourceNameContext } from '../context'
import type { FormulaStat } from '../types'

const rowStyle = {
  display: 'flex',
  justifyContent: 'flex-start',
  width: '100%',
  minHeight: 32,
  gap: 0.5,
  font: 'inherit',
  textAlign: 'left',
  borderRadius: 1,
  '@media (hover: hover)': { '&:hover': { backgroundColor: 'action.hover' } },
  '@media (pointer: coarse)': { minHeight: 44 },
  '&.Mui-focusVisible': { outline: '2px solid currentColor' },
}
// Each level is indented, but little enough to leave room on a phone.
const contentStyle = {
  listStyle: 'none',
  m: 0,
  ml: 1.5,
  mb: 1,
  pl: 1.5,
  borderLeft: (theme: Theme) => `1px solid ${theme.palette.divider}`,
}
const lineStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: 2,
  py: 0.25,
}
const valueStyle = { flexShrink: 0 }
const summaryStyle = { ...lineStyle, opacity: 0.7 }

/** A row for each stat, which opens into what the stat is made of. */
export function StatRows({ stats }: { stats: readonly FormulaStat[] }) {
  return stats.map((stat) => (
    <ExpandableRow key={JSON.stringify(stat.tag)} label={stat.name}>
      <StatSources stat={stat} />
    </ExpandableRow>
  ))
}

/**
 * A row that opens into a list. Its children are list items, and only render
 * while it is open. They can hold further rows.
 */
export function ExpandableRow({
  label,
  children,
}: {
  label: ReactNode
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <Box>
      <ButtonBase
        sx={rowStyle}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        <ExpandMoreIcon
          fontSize="small"
          sx={{ transform: open ? undefined : 'rotate(-90deg)' }}
        />
        <span>{label}</span>
      </ButtonBase>
      {open && (
        <Box component="ul" id={id} sx={contentStyle}>
          {children}
        </Box>
      )}
    </Box>
  )
}

/** What adds up to a stat. It is worked out here, so only once a row is open. */
function StatSources({ stat }: { stat: FormulaStat }) {
  const { t } = useTranslation('ui')
  const calc = useContext(CalcContext)
  const breakdown = useMemo(
    () => calc && statBreakdown(calc.traceStat(stat.tag)),
    [calc, stat.tag]
  )
  if (!breakdown) return null
  const { terms, limits, total } = breakdown
  if (!terms.length)
    return (
      <Box component="li" sx={summaryStyle}>
        <span>{t('statSources.none')}</span>
      </Box>
    )
  return (
    <>
      {terms.map((term, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: entries keep their order
        <StatTerm key={i} term={term} stat={stat} />
      ))}
      {!!limits.length && (
        <Summary name={t('statSources.total')} value={stat.format(total)} />
      )}
      {limits.map(({ op, val }) => (
        <Summary
          key={op}
          name={t(op === 'min' ? 'statSources.cap' : 'statSources.minimum')}
          value={stat.format(val)}
        />
      ))}
    </>
  )
}

/** One line of a stat: a source, or a part that isn't a plain sum of them. */
function StatTerm({ term, stat }: { term: Trace; stat: FormulaStat }) {
  const { t } = useTranslation('ui')
  const SourceName = useContext(StatSourceNameContext)
  return (
    <Box component="li" sx={lineStyle}>
      <span>
        {term.type === 'source' && SourceName ? (
          <SourceName source={term} />
        ) : (
          t('statSources.other')
        )}
      </span>
      <Box component="span" sx={valueStyle}>
        {stat.format(term.val)}
      </Box>
    </Box>
  )
}

function Summary({ name, value }: { name: string; value: string }) {
  return (
    <Box component="li" sx={summaryStyle}>
      <span>{name}</span>
      <Box component="span" sx={valueStyle}>
        {value}
      </Box>
    </Box>
  )
}
