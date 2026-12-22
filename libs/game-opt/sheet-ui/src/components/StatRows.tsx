import type {
  StatParts,
  Tag,
  Trace,
  TraceSource,
  TraceStat,
} from '@genshin-optimizer/game-opt/engine'
import {
  statBreakdown,
  statParts,
  statsIn,
} from '@genshin-optimizer/game-opt/engine'
import { CalcContext } from '@genshin-optimizer/game-opt/formula-ui'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import type { Theme } from '@mui/material'
import { Box, ButtonBase } from '@mui/material'
import type { ReactNode } from 'react'
import { useContext, useId, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { NestedStats, StatLabel } from '../context'
import { NestedStatsContext, StatSourceNameContext } from '../context'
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
  ml: { xs: 1, sm: 1.5 },
  mb: 1,
  pl: { xs: 1, sm: 1.5 },
  borderLeft: (theme: Theme) => `1px solid ${theme.palette.divider}`,
}
const lineStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: 2,
  py: 0.25,
}
const valueStyle = { flexShrink: 0, ml: 'auto' }
const summaryStyle = { ...lineStyle, opacity: 0.7 }

const tagId = (tag: Tag) => JSON.stringify(tag)

/** A row for each stat, which opens into what the stat is made of. */
export function StatRows({ stats }: { stats: readonly FormulaStat[] }) {
  return stats.map((stat) => (
    <ExpandableRow key={tagId(stat.tag)} label={stat.name}>
      <TracedStat tag={stat.tag}>
        {(trace) => <StatSources trace={trace} format={stat.format} />}
      </TracedStat>
    </ExpandableRow>
  ))
}

/**
 * A row that opens into a list. Its children are list items, and only render
 * while it is open. They can hold further rows.
 */
export function ExpandableRow({
  label,
  value,
  children,
}: {
  label: ReactNode
  /** Lines up with the values of the lines around the row. */
  value?: string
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
        {value !== undefined && (
          <>
            {' '}
            <Box component="span" sx={valueStyle}>
              {value}
            </Box>
          </>
        )}
      </ButtonBase>
      {open && (
        <Box component="ul" id={id} sx={contentStyle}>
          {children}
        </Box>
      )}
    </Box>
  )
}

/** Traces a stat. It is worked out here, so only once a row is open. */
function TracedStat({
  tag,
  children,
}: {
  tag: Tag
  children: (trace: TraceStat) => ReactNode
}) {
  const calc = useContext(CalcContext)
  const trace = useMemo(() => calc?.traceStat(tag), [calc, tag])
  return trace && children(trace)
}

type Format = StatLabel['format']

/** The parts of a stat with percentage bonuses, else what adds up to it. */
function StatSources({ trace, format }: { trace: TraceStat; format: Format }) {
  const nested = useContext(NestedStatsContext)
  const parts = useMemo(() => nested && statParts(trace), [nested, trace])
  return nested && parts ? (
    <Parts parts={parts} nested={nested} />
  ) : (
    <SumOfTerms trace={trace} format={format} />
  )
}

/** Base, percentage and flat parts, in the order they apply. */
function Parts({
  parts: { stat, base, percent, flat },
  nested,
}: {
  parts: StatParts
  nested: NestedStats
}) {
  const flatLabel = nested.describeFlat(stat.tag)
  return (
    <>
      {/* Another build can have other stages here, which start closed. */}
      <NestedStat key={tagId(base.tag)} trace={base} />
      {!!statBreakdown(percent).terms.length && (
        <NestedStat key={tagId(percent.tag)} trace={percent} />
      )}
      {!!flat.terms.length && (
        <li key={`flat:${tagId(stat.tag)}`}>
          <ExpandableRow
            label={flatLabel.name}
            value={flatLabel.format(flat.val)}
          >
            <Terms
              terms={flat.terms}
              stat={stat.tag}
              format={flatLabel.format}
            />
          </ExpandableRow>
        </li>
      )}
    </>
  )
}

/** A stat that is part of another one, or that a source scales on. */
function NestedStat({ trace }: { trace: TraceStat }) {
  const { t } = useTranslation('ui')
  const { name = t('statSources.other'), format = String } =
    useContext(NestedStatsContext)?.describe(trace.tag) ?? {}
  return (
    <li>
      <ExpandableRow label={name} value={format(trace.val)}>
        <StatSources trace={trace} format={format} />
      </ExpandableRow>
    </li>
  )
}

function SumOfTerms({ trace, format }: { trace: TraceStat; format: Format }) {
  const { t } = useTranslation('ui')
  const { terms, limits, total } = useMemo(() => statBreakdown(trace), [trace])
  if (!terms.length)
    return (
      <Box component="li" sx={summaryStyle}>
        <span>{t('statSources.none')}</span>
      </Box>
    )
  return (
    <>
      <Terms terms={terms} stat={trace.tag} format={format} />
      {!!limits.length && (
        <Line
          label={t('statSources.total')}
          value={format(total)}
          style={summaryStyle}
        />
      )}
      {limits.map(({ op, val }) => (
        <Line
          key={op}
          label={t(op === 'min' ? 'statSources.cap' : 'statSources.minimum')}
          value={format(val)}
          style={summaryStyle}
        />
      ))}
    </>
  )
}

/** What adds up to `stat`, or to a part of it. */
function Terms({
  terms,
  stat,
  format,
}: {
  terms: readonly Trace[]
  stat: Tag
  format: Format
}) {
  const { t } = useTranslation('ui')
  const nested = useContext(NestedStatsContext)
  const lines = useMemo(
    () => linesOf(terms, stat, nested),
    [terms, stat, nested]
  )
  const lineKeys = keysOf(lines, lineId)
  return lines.map(({ source, val, name, opens, reads, isFixed }, i) => {
    const readKeys = keysOf(reads, ({ tag }) => tagId(tag))
    const label = source ? <SourceName source={source} /> : name
    const generic = isFixed ? 'statSources.default' : 'statSources.other'
    return (
      <Line key={lineKeys[i]} label={label ?? t(generic)} value={format(val)}>
        {opens ? (
          <TracedStat tag={opens}>
            {(trace) => <NestedStat trace={trace} />}
          </TracedStat>
        ) : (
          !!reads.length &&
          reads.map((trace, i) => (
            <NestedStat key={readKeys[i]} trace={trace} />
          ))
        )}
      </Line>
    )
  })
}

type TermLine = {
  val: number
  /** The stat that the line opens into, if not everything it reads. */
  opens?: Tag
  reads: TraceStat[]
  source?: TraceSource
  name?: ReactNode
  /** Whether it is a number that the stat always starts from. */
  isFixed?: boolean
}

/**
 * React keys that follow what a line is about rather than its position, so that
 * switching builds keeps the same lines open.
 */
function keysOf<T>(items: readonly T[], idOf: (item: T) => string) {
  const counts = new Map<string, number>()
  return items.map((item) => {
    const id = idOf(item)
    const count = counts.get(id) ?? 0
    counts.set(id, count + 1)
    return `${id}:${count}`
  })
}

const lineId = ({ source, opens, reads }: TermLine) =>
  JSON.stringify(
    source
      ? [source.member, source.entry.tag]
      : [opens, reads.map(({ tag }) => tag)]
  )

/** A line for each source, and for each stat that `stat` is derived from. */
function linesOf(
  terms: readonly Trace[],
  stat: Tag,
  nested: NestedStats | undefined
) {
  const isShown = (tag: Tag) => !!nested?.describe(tag)
  const derived = new Map<string, TermLine>()
  const lines: TermLine[] = []
  for (const term of terms) {
    const { val } = term
    const reads = statsIn(term, isShown)
    if (term.type === 'source') {
      lines.push({ val, reads, source: term })
      continue
    }
    const origin = nested?.derivedFrom(stat, reads)
    const line = origin && derived.get(origin.key)
    if (line) {
      line.val += val
      line.reads = [...new Set([...line.reads, ...reads])]
      continue
    }
    const added = {
      val,
      reads,
      name: origin?.name,
      opens: origin?.stat,
      isFixed: term.type === 'const',
    }
    if (origin) derived.set(origin.key, added)
    lines.push(added)
  }
  return lines
}

/** A name and value, which opens if there is something below it. */
function Line({
  label,
  value,
  style = lineStyle,
  children,
}: {
  label: ReactNode
  value: string
  style?: typeof lineStyle
  children?: ReactNode
}) {
  if (children)
    return (
      <li>
        <ExpandableRow label={label} value={value}>
          {children}
        </ExpandableRow>
      </li>
    )
  return (
    <Box component="li" sx={style}>
      <span>{label}</span>
      <Box component="span" sx={valueStyle}>
        {value}
      </Box>
    </Box>
  )
}

function SourceName({ source }: { source: TraceSource }) {
  const { t } = useTranslation('ui')
  const Name = useContext(StatSourceNameContext)
  return Name ? <Name source={source} /> : t('statSources.other')
}
