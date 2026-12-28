import {
  Alert,
  type AlertProps,
  Snackbar,
  type SnackbarCloseReason,
  type SnackbarProps,
} from '@mui/material'
import type { Ref } from 'react'

export const undoButtonProps = {
  variant: 'text',
  color: 'inherit',
  sx: { minHeight: 44, fontWeight: 700 },
} as const

type Props = Pick<SnackbarProps, 'anchorOrigin' | 'autoHideDuration' | 'sx'> &
  Pick<
    AlertProps,
    'severity' | 'action' | 'role' | 'closeText' | 'children'
  > & {
    ref?: Ref<HTMLDivElement>
    /** The close button has no Snackbar reason. */
    onClose: (reason?: SnackbarCloseReason) => void
  }

/** Keep an undo action available when the player clicks elsewhere. */
export function NoticeSnackbar({
  ref,
  anchorOrigin = { vertical: 'bottom', horizontal: 'center' },
  autoHideDuration,
  sx,
  onClose,
  ...alert
}: Props) {
  return (
    <Snackbar
      ref={ref}
      open
      anchorOrigin={anchorOrigin}
      autoHideDuration={autoHideDuration}
      sx={sx}
      onClose={(_, reason) => {
        if (reason !== 'clickaway') onClose(reason)
      }}
    >
      <Alert
        {...alert}
        onClose={() => onClose()}
        sx={{
          alignItems: 'center',
          bgcolor: 'contentNormal.main',
          color: 'text.primary',
        }}
      />
    </Snackbar>
  )
}
