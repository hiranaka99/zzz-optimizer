import { type Unit, valueString } from '@genshin-optimizer/common/util'
import { isBetter, relativeGain } from '@genshin-optimizer/zzz/solver'
import { Box } from '@mui/material'
import type { ReactNode } from 'react'

/** How much more or less the target is worth than now */
export function Gain({
  value,
  current,
  unit,
  none = '0%',
}: {
  value: number
  current: number
  /** Of the target's value */
  unit: Unit
  /** Instead of a number, if both are the same apart from rounding errors */
  none?: ReactNode
}) {
  const better = isBetter(value, current)
  const worse = isBetter(current, value)
  return (
    <Box
      component="span"
      sx={{
        color: better ? 'success.light' : worse ? 'error.light' : undefined,
      }}
    >
      {better || worse ? gainText(value, current, unit) : none}
    </Box>
  )
}

/**
 * As a part of the current value. Nothing is a part of 0, so from there it is
 * both values, which can't be mistaken for one.
 */
function gainText(value: number, current: number, unit: Unit) {
  if (!current) return `${valueString(0, unit)} → ${valueString(value, unit)}`
  const gain = relativeGain(value, current)
  const text = valueString(gain, '%', 1)
  // A small change isn't none.
  if (!Number.parseFloat(text)) return gain > 0 ? '<0.1%' : '>-0.1%'
  return gain > 0 ? `+${text}` : text
}
