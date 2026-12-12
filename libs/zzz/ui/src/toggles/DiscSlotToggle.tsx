import type { SolidToggleButtonGroupProps } from '@genshin-optimizer/common/ui'
import { SolidToggleButtonGroup } from '@genshin-optimizer/common/ui'
import { handleMultiSelect } from '@genshin-optimizer/common/util'
import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import { Chip, ToggleButton } from '@mui/material'
import type { ReactNode } from 'react'

type DiscSlotToggleProps = Omit<
  SolidToggleButtonGroupProps,
  'onChange' | 'value'
> & {
  onChange: (value: DiscSlotKey[]) => void
  value: DiscSlotKey[]
  totals: Record<DiscSlotKey, ReactNode>
}

const slotHandler = handleMultiSelect([...allDiscSlotKeys])

export function DiscSlotToggle({
  value,
  totals,
  onChange,
  ...props
}: DiscSlotToggleProps) {
  return (
    <SolidToggleButtonGroup
      fullWidth
      value={value}
      size="small"
      sx={{
        '@media (max-width: 479px)': {
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 0.5,
          '& .MuiToggleButton-root.MuiToggleButtonGroup-grouped': {
            borderRadius: 1,
            m: 0,
          },
        },
      }}
      {...props}
    >
      {allDiscSlotKeys.map((slotKey) => (
        <ToggleButton
          key={slotKey}
          sx={{
            flexDirection: { xs: 'column', sm: 'row' },
            gap: { xs: 0.25, sm: 1 },
            flexWrap: 'wrap',
            px: 0.25,
            '@media (pointer: coarse)': { minWidth: 44, minHeight: 44 },
            '& .MuiChip-label': { px: 0.5 },
          }}
          value={slotKey}
          onClick={() => onChange(slotHandler(value, slotKey))}
        >
          {slotKey}
          <Chip label={totals[slotKey]} size="small" />
        </ToggleButton>
      ))}
    </SolidToggleButtonGroup>
  )
}
