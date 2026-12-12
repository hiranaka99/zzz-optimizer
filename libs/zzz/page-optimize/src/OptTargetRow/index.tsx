import { Box } from '@mui/material'
import type { Ref } from 'react'
import { AfterShockOverlayToggle } from './AfterShockOverlayToggle'
import { AttributeOverlaySelector } from './AttributeOverlaySelector'
import { CritModeSelector } from './CritModeSelector'
import { DimensionSelector } from './DimensionSelector'
import { OptSelector } from './OptSelector'
import { SpecificDmgTypeSelector } from './SpecificDmgTypeSelector'

/** Optimization target controls; lives in the page context bar. */
export function OptTargetRow({
  targetRef,
}: {
  targetRef?: Ref<HTMLButtonElement>
}) {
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
      <OptSelector ref={targetRef} />
      <DimensionSelector />
      <SpecificDmgTypeSelector />
      <AttributeOverlaySelector />
      <AfterShockOverlayToggle />
      <CritModeSelector />
    </Box>
  )
}
