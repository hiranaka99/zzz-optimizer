import TuneIcon from '@mui/icons-material/Tune'
import { Box, IconButton, useMediaQuery, useTheme } from '@mui/material'
import { memo, type Ref, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { targetOptionsId } from '../optimizeSections'
import { AfterShockOverlayToggle } from './AfterShockOverlayToggle'
import { AttributeOverlaySelector } from './AttributeOverlaySelector'
import { CritModeSelector } from './CritModeSelector'
import { DimensionSelector } from './DimensionSelector'
import { OptSelector, type OptTargetHandle } from './OptSelector'
import { SpecificDmgTypeSelector } from './SpecificDmgTypeSelector'

export type { OptTargetHandle } from './OptSelector'

/**
 * Optimization target controls; lives in the page context bar. Phones fold the
 * metric and hit mode away, so that the sticky bar leaves room for the page.
 */
export const OptTargetRow = memo(function OptTargetRow({
  targetRef,
}: {
  targetRef?: Ref<OptTargetHandle>
}) {
  const { t } = useTranslation('page_optimize')
  const compact = useMediaQuery(useTheme().breakpoints.down('sm'))
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: { xs: 'wrap', md: 'nowrap' },
        gap: 1,
        flexGrow: 1,
        flexBasis: { xs: 0, sm: 'auto' },
        minWidth: 0,
      }}
    >
      <OptSelector ref={targetRef} />
      {compact && (
        <IconButton
          id={targetOptionsId}
          aria-label={t('targetOptions')}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
          sx={{ width: 44, height: 44, flexShrink: 0 }}
        >
          <TuneIcon />
        </IconButton>
      )}
      {(!compact || open) && (
        <Box
          id={id}
          sx={{
            display: { xs: 'flex', md: 'contents' },
            // Phones give it a line of its own, below the target
            flexBasis: { xs: '100%', sm: 'auto' },
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1,
          }}
        >
          <DimensionSelector />
          <SpecificDmgTypeSelector />
          <AttributeOverlaySelector />
          <AfterShockOverlayToggle />
          <CritModeSelector />
        </Box>
      )}
    </Box>
  )
})
