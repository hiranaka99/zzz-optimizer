import { SetConditionalContext } from '@genshin-optimizer/game-opt/sheet-ui'
import * as Velina from '@genshin-optimizer/zzz/formula/meta/char/Velina'
import { type ReactNode, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { SheetSelect } from './SheetSelect'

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
    <SheetSelect
      transparent
      label={t(field)}
      value={value}
      onChange={(value) => setConditional(sheet, name, 'Velina', null, value)}
    >
      {children}
    </SheetSelect>
  )
}
