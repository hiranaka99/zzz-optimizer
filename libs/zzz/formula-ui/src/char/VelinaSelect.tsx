import { SetConditionalContext } from '@genshin-optimizer/game-opt/sheet-ui'
import * as Velina from '@genshin-optimizer/zzz/formula/meta/char/Velina'
import { Select } from '@mui/material'
import { type ReactNode, useContext } from 'react'
import { useTranslation } from 'react-i18next'

export function VelinaSelect({
  field,
  value,
  children,
}: {
  field: 'windAbloom' | 'windContributor' | 'vortexOwner' | 'vortexContributor'
  value: number
  children: ReactNode
}) {
  const { t } = useTranslation('char_Velina')
  const setConditional = useContext(SetConditionalContext)
  const { sheet, name } = Velina.conditionals[field]
  return (
    <Select
      native
      size="small"
      variant="outlined"
      color="primary"
      inputProps={{ 'aria-label': t(field) }}
      sx={{
        bgcolor: 'transparent',
        '& select:focus': { bgcolor: 'transparent' },
      }}
      value={value}
      onChange={(event) =>
        setConditional(sheet, name, 'Velina', null, Number(event.target.value))
      }
    >
      {children}
    </Select>
  )
}
