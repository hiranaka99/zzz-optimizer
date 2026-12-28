import { Select } from '@mui/material'
import type { ReactNode } from 'react'

/** A choice between numbered `option`s in a sheet's field */
export function SheetSelect({
  label,
  disabled,
  transparent,
  value,
  onChange,
  children,
}: {
  label: string
  disabled?: boolean
  transparent?: boolean
  value: number
  onChange: (value: number) => void
  children: ReactNode
}) {
  return (
    <Select
      native
      size="small"
      disabled={disabled}
      inputProps={{ 'aria-label': label }}
      sx={
        transparent
          ? {
              bgcolor: 'transparent',
              '& select:focus': { bgcolor: 'transparent' },
            }
          : undefined
      }
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
    >
      {children}
    </Select>
  )
}
