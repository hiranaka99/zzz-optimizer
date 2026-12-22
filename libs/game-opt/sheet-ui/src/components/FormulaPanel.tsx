import CloseIcon from '@mui/icons-material/Close'
import type { Theme } from '@mui/material'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from '@mui/material'
import type { Ref } from 'react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { FormulaDetails, type FormulaResult } from './FormulaDetails'

// The tooltip's own colours, so the formula reads the same in both.
const paperStyle = {
  m: { xs: 1, sm: 4 },
  width: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)' },
  maxHeight: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)' },
  color: 'common.white',
  backgroundColor: 'common.black',
  backgroundImage: 'none',
  border: (theme: Theme) => `1px solid ${theme.palette.divider}`,
}

/** The formula of a value, in a dialog that stays open. */
export function FormulaPanel({
  ref,
  open,
  onClose,
  onExited,
  onDebug,
  computed,
}: {
  ref?: Ref<HTMLDivElement>
  open: boolean
  onClose: () => void
  onExited: () => void
  /** Opens the debug view on top of the panel, where that view is available. */
  onDebug?: () => void
  computed: FormulaResult
}) {
  const { t } = useTranslation('ui')
  const titleId = useId()
  return (
    <Dialog
      ref={ref}
      open={open}
      onClose={onClose}
      // React bubbles clicks to the row that rendered this dialog.
      onClick={(e) => e.stopPropagation()}
      aria-labelledby={titleId}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { sx: paperStyle }, transition: { onExited } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', pr: 1 }}>
        <DialogTitle id={titleId} sx={{ flexGrow: 1 }}>
          {t('formulaDetails')}
        </DialogTitle>
        <IconButton
          aria-label={t('close')}
          color="inherit"
          onClick={onClose}
          sx={{ width: 44, height: 44 }}
        >
          <CloseIcon />
        </IconButton>
      </Box>
      <DialogContent dividers sx={{ overflowWrap: 'anywhere' }}>
        <FormulaDetails computed={computed} expandable />
      </DialogContent>
      {onDebug && (
        <DialogActions>
          <Button variant="text" color="inherit" onClick={onDebug}>
            {t('openDebugView')}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  )
}
