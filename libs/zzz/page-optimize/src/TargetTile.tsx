import { CardThemed } from '@genshin-optimizer/common/ui'
import { getUnitStr, valueString } from '@genshin-optimizer/common/util'
import {
  OptTargetSelectedLabel,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { Box, CardContent, Typography } from '@mui/material'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { changeText } from './Optimize/BuildSummary'

/** The target's value with equipped gear, to see what each edit does to it. */
export function TargetTile() {
  const { t } = useTranslation('page_optimize')
  const { ref, tag } = useResolvedOptTarget()
  const value = useEquippedOptTargetValue()
  const titleId = useId()
  const target = JSON.stringify(ref)
  const [seen, setSeen] = useState<{
    target?: string
    value?: number
    /** The value before the last edit that changed it. */
    before?: number
  }>({ target, value })
  // While a sheet loads or the hit is inactive, keep the last value to compare.
  if (
    target !== seen.target ||
    (value !== undefined && !Object.is(value, seen.value))
  )
    setSeen({
      target,
      value,
      before: target === seen.target ? seen.value : undefined,
    })
  if (!ref || !tag || value === undefined) return null
  const { before } = seen
  const change = before === undefined ? undefined : changeText(value, before)
  return (
    <CardThemed role="group" aria-labelledby={titleId}>
      <CardContent sx={{ py: 1, '&:last-child': { pb: 1 } }}>
        <Typography id={titleId} variant="body2" color="text.secondary">
          {t('targetNow')}
        </Typography>
        <Box sx={{ typography: 'body2', overflowWrap: 'anywhere' }}>
          <OptTargetSelectedLabel formulaRef={ref} attribute={tag.attribute} />
        </Box>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            columnGap: 1,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <Typography
            component="strong"
            sx={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.25 }}
          >
            {valueString(value, getUnitStr(tag.q ?? ''))}
          </Typography>
          <Typography variant="body2" component="span">
            {t([`metric.${ref.dim}`, 'unknownMetric'])}
          </Typography>
          {change && (
            <Typography
              variant="body2"
              component="span"
              sx={{
                color: value > before! ? 'success.light' : 'error.light',
              }}
            >
              <strong>{change}</strong> {t('sinceLastEdit')}
            </Typography>
          )}
        </Box>
      </CardContent>
    </CardThemed>
  )
}
