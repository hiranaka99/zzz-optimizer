import { Box } from '@mui/material'
import { AfterShockOverlayToggle } from './AfterShockOverlayToggle'
import { AttributeOverlaySelector } from './AttributeOverlaySelector'
import { CritModeSelector } from './CritModeSelector'
import { DimensionSelector } from './DimensionSelector'
import { OptSelector } from './OptSelector'
import { SpecificDmgTypeSelector } from './SpecificDmgTypeSelector'

/** Optimization target controls; lives in the page context bar. */
export function OptTargetRow() {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: { xs: 'wrap', md: 'nowrap' },
        gap: 1,
        flexGrow: 1,
        minWidth: 0,
      }}
    >
      <OptSelector />
      <DimensionSelector />
      <SpecificDmgTypeSelector />
      <AttributeOverlaySelector />
      <AfterShockOverlayToggle />
      <CritModeSelector />
    </Box>
  )
}
