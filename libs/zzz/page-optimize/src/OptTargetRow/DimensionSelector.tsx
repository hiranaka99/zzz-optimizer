import { isDamageRef, withDim } from '@genshin-optimizer/zzz/formula'
import {
  type ResolvedTargetHit,
  useEquippedValue,
} from '@genshin-optimizer/zzz/formula-ui'
import { ToggleButton, ToggleButtonGroup } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { ChangeHit } from './useTargetHits'

export function DimensionSelector({
  hit: { ref, dims: live, reads },
  change,
  damageOnly,
}: {
  hit: ResolvedTargetHit
  change: ChangeHit
  damageOnly?: boolean
}) {
  const { t } = useTranslation('page_optimize')
  const equippedValue = useEquippedValue()
  if (!ref) return null
  // Parry Guard, for one, only deals Daze. Its DMG would be 0 with any gear.
  const dims = live.filter((dim) => {
    if (damageOnly && !isDamageRef({ sheet: ref.sheet, dim })) return false
    const read = reads?.get(dim)
    return (
      dim === ref.dim || ref.sheet === 'stat' || (read && equippedValue(read))
    )
  })
  if (!dims.length || (dims.length === 1 && dims[0] === ref.dim)) return null

  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={ref.dim}
      aria-label={t('targetMetric')}
      onChange={(_, dim: string | null) => {
        if (dim && dim !== ref.dim) change((ref) => withDim(ref, dim))
      }}
      sx={{ flexShrink: 0 }}
    >
      {dims.map((dim) => (
        <ToggleButton key={dim} value={dim}>
          {t([`metric.${dim}`, 'unknownMetric'])}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
