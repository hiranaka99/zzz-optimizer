import { Box } from '@mui/material'
import { memo, type Ref } from 'react'
import { AfterShockOverlayToggle } from './AfterShockOverlayToggle'
import { AttributeOverlaySelector } from './AttributeOverlaySelector'
import { CritModeSelector } from './CritModeSelector'
import { DimensionSelector } from './DimensionSelector'
import { OptSelector, type OptTargetHandle } from './OptSelector'
import { SpecificDmgTypeSelector } from './SpecificDmgTypeSelector'

export type { OptTargetHandle } from './OptSelector'

/** Optimization target controls; lives in the page context bar. */
export const OptTargetRow = memo(function OptTargetRow({
  targetRef,
}: {
  targetRef?: Ref<OptTargetHandle>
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
})
