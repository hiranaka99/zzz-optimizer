import { DropdownButton } from '@genshin-optimizer/common/ui'
import type { DiscRarityKey } from '@genshin-optimizer/zzz/consts'
import { allDiscRarityKeys } from '@genshin-optimizer/zzz/consts'
import { MenuItem } from '@mui/material'
import { useTranslation } from 'react-i18next'

export function DiscRarityDropdown({
  rarity,
  onRarityChange,
  disabled,
}: {
  rarity: DiscRarityKey
  onRarityChange: (rarity: DiscRarityKey) => void
  disabled: boolean
}) {
  const { t } = useTranslation('disc')
  return (
    <DropdownButton
      disabled={disabled}
      aria-label={`${t('editor.rarity')} ${rarity}`}
      title={rarity}
      color="success"
    >
      {allDiscRarityKeys.map((rarity) => (
        <MenuItem key={rarity} onClick={() => onRarityChange(rarity)}>
          {rarity}
        </MenuItem>
      ))}
    </DropdownButton>
  )
}
