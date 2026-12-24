import {
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import {
  AriaAbloomStatus,
  OptTargetLabel,
  OrdinaryLuminizeStatus,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { Alert, Button } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useHitIssues } from '../OptTargetRow/useTargetHits'
import { focusSearchControls } from '../optimizeSections'

/** Names the hits of several that add nothing to the total. */
export function HitWarnings({
  sourceStatus,
}: {
  /** Remielle's Voidflare sources make one of the hits unavailable. */
  sourceStatus: boolean
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const { key } = useCharacterContext()!
  const { hits, available } = useResolvedOptTarget()
  const { issues, missing } = useHitIssues()
  const withIssue = (issue: 'unavailable' | 'zero') =>
    hits.filter((_, i) => issues[i] === issue)
  // Without any available hit, the panel already says what a search needs.
  const unavailable = available ? withIssue('unavailable') : []
  const zero = withIssue('zero')
  return (
    <>
      {!!unavailable.length && (
        <Alert severity="warning">
          {t('unavailableHits', { count: unavailable.length })}
          <OptTargetLabel target={{ hits: unavailable, several: true }} />
          {sourceStatus && <OrdinaryLuminizeStatus />}
          {unavailable.some(
            ({ ref }) => ref?.name === 'perfectPitchAbloomDmg'
          ) && <AriaAbloomStatus />}
        </Alert>
      )}
      {!!zero.length && (
        <Alert severity="warning">
          {t('zeroHits', { count: zero.length })}
          <OptTargetLabel target={{ hits: zero, several: true }} />
        </Alert>
      )}
      {!!missing && (
        <Alert
          severity="warning"
          sx={{ alignItems: 'center' }}
          action={
            <Button
              color="inherit"
              variant="outlined"
              size="small"
              sx={{ minHeight: { xs: 44, sm: 32 } }}
              onClick={() => {
                // Only the hits that still exist are saved.
                database.teams.setTargetHits(key, (hits) => [...hits])
                focusSearchControls()
              }}
            >
              {t('dropMissingHits', { count: missing })}
            </Button>
          }
        >
          {t('missingHits', { count: missing })}
        </Alert>
      )}
    </>
  )
}
