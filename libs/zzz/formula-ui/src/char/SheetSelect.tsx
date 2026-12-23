import { Select } from '@mui/material'
import type { ReactNode } from 'react'

/** A choice between numbered `option`s in a sheet's field */
export function SheetSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  children: ReactNode
}) {
  return (
    <Select
      native
      size="small"
      variant="outlined"
      color="primary"
      inputProps={{ 'aria-label': label }}
      sx={{
        bgcolor: 'transparent',
        '& select:focus': { bgcolor: 'transparent' },
      }}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
    >
      {children}
    </Select>
  )
}
