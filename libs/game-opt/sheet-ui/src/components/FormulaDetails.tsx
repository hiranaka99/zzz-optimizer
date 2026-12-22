import { getUnitStr, valueString } from '@genshin-optimizer/common/util'
import type { CalcMeta, Tag } from '@genshin-optimizer/game-opt/engine'
import type { CalcResult } from '@genshin-optimizer/pando/engine'
import { Box, Divider, Stack, Typography } from '@mui/material'
import { useContext, useMemo } from 'react'
import {
  FormulaTextCacheContext,
  FormulaTextContext,
  FullTagDisplayContext,
} from '../context'
import type { FormulaText } from '../types'
import { StatRows } from './StatRows'

export type FormulaResult = CalcResult<number, CalcMeta<Tag, string>>

/** The stats to open below the headline: the value's own, and its formula's. */
function statsOf({ stat, stats = [] }: FormulaText) {
  return stat ? [stat, ...stats] : stats
}

/** The value, its formula and a row for each factor. */
export function FormulaDetails({
  computed,
  expandable = false,
}: {
  computed: FormulaResult
  /** Below each formula, let its stats be opened to list their sources. */
  expandable?: boolean
}) {
  const FullTagDisplay = useContext(FullTagDisplayContext)
  const formulaText = useContext(FormulaTextContext)
  const formulaTextCache = useContext(FormulaTextCacheContext)
  const tag = computed.meta.tag!
  const name = tag['name'] || tag['q'] || ''
  const valDisplay = valueString(computed.val, getUnitStr(name))
  const fText = useMemo(
    () => formulaText(computed as any, formulaTextCache),
    [computed, formulaText, formulaTextCache]
  )
  return (
    <Typography component="div">
      <Box sx={{ display: 'flex', gap: 1 }}>
        <FullTagDisplay tag={tag} />
        <span>{valDisplay}</span>
      </Box>
      <Divider />
      <Box>{fText.formula}</Box>
      {expandable && <StatRows stats={statsOf(fText)} />}
      <Stack spacing={1} sx={{ pl: 1, pt: 1 }}>
        {fText.deps.map((dep, i) => (
          <Box key={i}>
            <Box>{dep.name}</Box>
            <Divider />
            <Box> {dep.formula}</Box>
            {expandable && dep.stats && <StatRows stats={dep.stats} />}
          </Box>
        ))}
      </Stack>
    </Typography>
  )
}
