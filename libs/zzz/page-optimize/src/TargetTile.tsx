import { CardThemed } from '@genshin-optimizer/common/ui'
import { valueString } from '@genshin-optimizer/common/util'
import { countedHits } from '@genshin-optimizer/zzz/db'
import { useCharacterContext } from '@genshin-optimizer/zzz/db-ui'
import {
  OptTargetLabel,
  SetupOwnerTag,
  shareTexts,
  targetMetricKey,
  targetUnit,
  useEquippedHitTotals,
  useEquippedOptTargetValue,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { Box, CardContent, Typography } from '@mui/material'
import { useContext, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { changeText } from './Optimize/BuildSummary'
import { EquippedSecondStat } from './Optimize/SecondStat'
import { useTargetName } from './OptTargetRow/useTargetHits'
import { TargetChoiceContext, useTargetAgent } from './targetChoice'

/** The target's value with equipped gear, to see what each edit does to it. */
export function TargetTile() {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const resolved = useResolvedOptTarget()
  const value = useEquippedOptTargetValue()
  const hitTotals = useEquippedHitTotals()
  const name = useTargetName()
  const geared = t(`charNames_gen:${useCharacterContext()!.key}`)
  const agent = useTargetAgent()
  const chosen = useContext(TargetChoiceContext).agent
  const titleId = useId()
  // Whether the enemy is Stunned is a setting, whose effect the player can see.
  const target = JSON.stringify(
    countedHits(resolved.list.map(({ ref, count }) => ({ ref, count })))
  )
  const [seen, setSeen] = useState<{
    target?: string
    value?: number
    /** The value before the last edit that changed it. */
    before?: number
  }>({ target, value })
  // While a sheet loads or no hit is available, keep the last value to compare.
  if (
    target !== seen.target ||
    (value !== undefined && !Object.is(value, seen.value))
  )
    setSeen({
      target,
      value,
      before: target === seen.target ? seen.value : undefined,
    })
  if (value === undefined) return null
  const { before } = seen
  const change = before === undefined ? undefined : changeText(value, before)
  return (
    <CardThemed role="group" aria-labelledby={titleId}>
      <CardContent sx={{ py: 1, '&:last-child': { pb: 1 } }}>
        <Typography id={titleId} variant="body2" color="text.secondary">
          {agent
            ? t('agentTargetNow', {
                agent: t(`charNames_gen:${agent}`),
                geared,
              })
            : // On the Setup tab, while the search uses another one.
              t(chosen ? 'ownTargetNow' : 'targetNow', { agent: geared })}
        </Typography>
        <Box sx={{ typography: 'body2', overflowWrap: 'anywhere' }}>
          {name && <strong>{name}</strong>}
          <SetupOwnerTag>
            <OptTargetLabel
              target={resolved}
              shares={hitTotals && shareTexts(hitTotals)}
            />
          </SetupOwnerTag>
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
            {valueString(value, targetUnit(resolved))}
          </Typography>
          <Typography variant="body2" component="span">
            {t([targetMetricKey(resolved), 'unknownMetric'])}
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
        {agent && <EquippedSecondStat />}
      </CardContent>
    </CardThemed>
  )
}
