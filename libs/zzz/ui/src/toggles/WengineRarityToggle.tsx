import type { SolidToggleButtonGroupProps } from '@genshin-optimizer/common/ui'
import { SolidToggleButtonGroup } from '@genshin-optimizer/common/ui'
import { handleMultiSelect } from '@genshin-optimizer/common/util'
import type { WengineRarityKey } from '@genshin-optimizer/zzz/consts'
import { allWengineRarityKeys } from '@genshin-optimizer/zzz/consts'
import { Chip, ToggleButton } from '@mui/material'
import type { ReactNode } from 'react'

type WengineRarityToggleProps = Pick<
  SolidToggleButtonGroupProps,
  'sx' | 'fullWidth'
> & {
  onChange: (value: WengineRarityKey[]) => void
  value: WengineRarityKey[]
  totals: Record<WengineRarityKey, ReactNode>
}
const rarityHandler = handleMultiSelect([...allWengineRarityKeys])
export function WengineRarityToggle({
  value,
  totals,
  onChange,
  ...props
}: WengineRarityToggleProps) {
  return (
    <SolidToggleButtonGroup size="small" value={value} {...props}>
      {allWengineRarityKeys.map((wrk) => (
        <ToggleButton
          key={wrk}
          value={wrk}
          sx={(theme) => ({
            flex: 1,
            minWidth: '6em',
            [theme.breakpoints.down('sm')]: { minWidth: 0, p: 1 },
            '&&&.Mui-selected': {
              color: 'common.black',
              '&:hover': { color: 'common.white' },
            },
          })}
          onClick={() => onChange(rarityHandler(value, wrk))}
        >
          <strong>{wrk}</strong>
          <Chip
            label={totals[wrk]}
            size="small"
            sx={{ bgcolor: 'contentDark.main', color: 'common.white' }}
          />
        </ToggleButton>
      ))}
    </SolidToggleButtonGroup>
  )
}
