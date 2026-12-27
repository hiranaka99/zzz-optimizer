import type { Theme } from '@mui/material'
import { styled, ToggleButton, ToggleButtonGroup } from '@mui/material'

export type { ToggleButtonGroupProps as SolidToggleButtonGroupProps } from '@mui/material'

function toggleStyles(
  theme: Theme,
  selectedColor: 'primary' | 'success' = 'success'
) {
  const base = theme.palette.secondary
  const selected = theme.palette[selectedColor]
  return {
    '&': { backgroundColor: base.main, color: base.contrastText },
    '&:hover': { backgroundColor: base.dark },
    '&.Mui-selected': {
      backgroundColor: selected.main,
      color: selected.contrastText,
    },
    '&.Mui-selected:hover': { backgroundColor: selected.dark },
    '&.Mui-disabled': { backgroundColor: base.dark },
    '&.Mui-selected.Mui-disabled': { backgroundColor: selected.dark },
  }
}

export const SolidToggleButtonGroup = styled(ToggleButtonGroup)(
  ({ theme }) => ({
    '& .MuiToggleButtonGroup-grouped': toggleStyles(theme),
    '& .MuiToggleButtonGroup-grouped:hover': {
      transition: 'background-color 0.25s ease',
    },
  })
)

export const SolidColoredToggleButton = styled(ToggleButton, {
  shouldForwardProp: (prop) => prop !== 'selectedColor',
})<{ selectedColor?: 'primary' | 'success' }>(({ theme, selectedColor }) =>
  toggleStyles(theme, selectedColor)
)
