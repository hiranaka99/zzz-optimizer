import { getUnitStr } from '@genshin-optimizer/common/util'
import type { TargetHit } from '@genshin-optimizer/zzz/db'
import { Box, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { ResolvedOptTarget, ResolvedTargetHit } from './agentCalculator'
import { OptTargetSelectedLabel } from './optTargetDisplay'

/** The text for what a target measures, in `page_optimize` */
export const targetMetricKey = ({
  several,
  ref,
}: {
  several: boolean
  ref?: { dim: string } | undefined
}) => (several ? 'metric.total' : `metric.${ref?.dim}`)

/** The unit of a target's value. Several hits add up to DMG, which has none. */
export const targetUnit = ({
  several,
  tag,
}: Pick<ResolvedOptTarget, 'several' | 'tag'>) =>
  getUnitStr((!several && tag?.q) || '')

/** One hit of a target. The attribute can depend on the squad. */
export function TargetHitLabel({
  hit: { ref, tag },
  inline = false,
}: {
  hit: Partial<Pick<ResolvedTargetHit, 'ref' | 'tag'>>
  inline?: boolean
}) {
  return (
    ref && (
      <OptTargetSelectedLabel
        formulaRef={ref}
        attribute={tag?.attribute}
        inline={inline}
      />
    )
  )
}

/**
 * Tells hits with a Stunned enemy from the others, if a target has both. The
 * same hit can be in it once for each.
 */
export function HitStunned({
  hit: { stunned },
}: {
  hit: Pick<TargetHit, 'stunned'>
}) {
  const { t } = useTranslation('page_optimize')
  return stunned === undefined
    ? null
    : t(stunned ? 'hitStunned' : 'hitNotStunned')
}

/** Names a target: its hit, or every one of several hits with its count. */
export function OptTargetLabel({
  target: { hits, several },
  inline = false,
  shares,
}: {
  target: Pick<ResolvedOptTarget, 'hits' | 'several'>
  inline?: boolean
  /** How much of the total each of several hits adds, from `shareTexts` */
  shares?: readonly (string | undefined)[]
}) {
  const { t } = useTranslation('page_optimize')
  if (!several) return <TargetHitLabel hit={hits[0]} inline={inline} />
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {hits.map((hit, i) => (
        <Box
          key={`${i}:${hit.ref?.name}`}
          component="li"
          sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}
        >
          <TargetHitLabel hit={hit} inline={inline} />
          <Typography
            component="strong"
            variant="body2"
            sx={{ fontWeight: 700, flexShrink: 0 }}
          >
            {t('hitCount', { value: hit.count })}
          </Typography>
          {hit.stunned !== undefined && (
            <Typography
              component="span"
              variant="body2"
              sx={{ flexShrink: 0, color: 'text.secondary' }}
            >
              <HitStunned hit={hit} />
            </Typography>
          )}
          {hit.available && shares?.[i] && (
            <Typography
              component="span"
              variant="body2"
              sx={{ ml: 'auto', flexShrink: 0 }}
            >
              {shares[i]}
            </Typography>
          )}
          {!hit.available && (
            <Typography
              component="span"
              variant="body2"
              sx={{ color: 'warning.light' }}
            >
              {t('unavailableTarget')}
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  )
}
