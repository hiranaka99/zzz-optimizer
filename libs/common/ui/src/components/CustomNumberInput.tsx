import type { InputProps } from '@mui/material'
import { InputBase, styled } from '@mui/material'
import { useNumberDraft } from './useNumberDraft'

export type CustomNumberInputProps = Omit<InputProps, 'onChange'> & {
  value?: number
  onChange: (newValue: number) => void
  float?: boolean
}

export const StyledInputBase = styled(InputBase)(
  ({ theme, color = 'primary' }) => ({
    backgroundColor: theme.palette[color].main,
    transition: 'all 0.5s ease',
    '&:hover': {
      backgroundColor: theme.palette[color].dark,
    },
    '&.Mui-focused': {
      backgroundColor: theme.palette[color].dark,
    },
    '&.Mui-disabled': {
      backgroundColor: theme.palette[color].dark,
    },
  })
)

export function CustomNumberInput({
  value = 0,
  onChange,
  inputProps = {},
  float = false,
  ...props
}: CustomNumberInputProps) {
  const { min, max } = inputProps
  const { draft, setDraft, commit } = useNumberDraft(value, onChange, {
    float,
    min,
    max,
  })

  return (
    <StyledInputBase
      value={draft}
      aria-label="custom-input"
      type="number"
      inputProps={{ step: float ? 0.1 : 1, ...inputProps }}
      onChange={(event) => setDraft(event.target.value)}
      onBlurCapture={commit}
      onKeyDown={(event) => event.key === 'Enter' && commit()}
      {...props}
    />
  )
}
