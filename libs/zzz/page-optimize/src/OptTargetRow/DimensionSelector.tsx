import {
  useCharacterContext,
  useDatabaseContext,
} from '@genshin-optimizer/zzz/db-ui'
import { withDim } from '@genshin-optimizer/zzz/formula'
import {
  useEquippedValue,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { ToggleButton, ToggleButtonGroup } from '@mui/material'
import { useTranslation } from 'react-i18next'

export function DimensionSelector() {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const character = useCharacterContext()!
  const { ref, dims: live, reads } = useResolvedOptTarget()
  const equippedValue = useEquippedValue()
  // Parry Guard, for one, only deals Daze. Its DMG would be 0 with any gear.
  const dims = live.filter((dim) => {
    const read = reads?.get(dim)
    return (
      dim === ref?.dim || ref?.sheet === 'stat' || (read && equippedValue(read))
    )
  })
  if (!ref || !dims.length || (dims.length === 1 && dims[0] === ref.dim))
    return null

  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={ref.dim}
      aria-label={t('targetMetric')}
      onChange={(_, dim: string | null) => {
        if (!dim || dim === ref.dim) return
        const next = withDim(ref, dim)
        if (next) database.teams.setFrame0(character.key, { ref: next })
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
