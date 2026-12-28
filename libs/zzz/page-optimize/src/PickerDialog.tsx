import CloseIcon from '@mui/icons-material/Close'
import {
  Dialog,
  DialogTitle,
  IconButton,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import type { ReactNode } from 'react'

export function PickerDialog({
  open,
  title,
  closeLabel,
  onClose,
  onEscape = onClose,
  onExited,
  fullHeight,
  children,
}: {
  open: boolean
  title: string
  closeLabel: string
  onClose: () => void
  onEscape?: () => void
  onExited?: () => void
  fullHeight?: boolean
  children: ReactNode
}) {
  const fullScreen = useMediaQuery(useTheme().breakpoints.down('sm'))
  return (
    <Dialog
      open={open}
      onClose={(_, reason) =>
        reason === 'escapeKeyDown' ? onEscape() : onClose()
      }
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
      slotProps={{
        paper: {
          sx: {
            bgcolor: 'contentNormal.main',
            backgroundImage: 'none',
            height: fullHeight ? '100%' : undefined,
          },
        },
        transition: { onExited },
      }}
    >
      <DialogTitle
        sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1 }}
      >
        {title}
        <IconButton
          aria-label={closeLabel}
          onClick={onClose}
          sx={{ ml: 'auto', mr: -1, width: 44, height: 44 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      {children}
    </Dialog>
  )
}
