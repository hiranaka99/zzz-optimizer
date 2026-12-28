import { DropdownButton } from '@genshin-optimizer/common/ui'
import { allPhaseKeys, type PhaseKey } from '@genshin-optimizer/zzz/consts'
import { MenuItem } from '@mui/material'
import { useTranslation } from 'react-i18next'

export function PhaseDropdown({
  phase,
  setPhase,
  focusMenu = false,
}: {
  phase: PhaseKey
  setPhase: (r: PhaseKey) => void
  /** Moves the focus into the open menu */
  focusMenu?: boolean
}) {
  const { t } = useTranslation('ui')
  return (
    <DropdownButton title={t('phase', { value: phase })} focusMenu={focusMenu}>
      {allPhaseKeys.map((r) => (
        <MenuItem
          key={r}
          onClick={() => setPhase(r)}
          selected={phase === r}
          disabled={phase === r}
        >
          {t('phase', { value: r })}
        </MenuItem>
      ))}
    </DropdownButton>
  )
}
