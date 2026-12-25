import CloseIcon from '@mui/icons-material/Close'
import {
  Alert,
  Button,
  IconButton,
  Snackbar,
  type SnackbarCloseReason,
} from '@mui/material'
import { type Ref, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import type { GearNotice } from './useGearMove'
import { useGearMoveText } from './useGearMoveText'

type GearMoveNoticeProps = {
  notice: GearNotice
  onUndo: () => void
  /** The reason is missing if the player used the close button. */
  onClose: (reason?: SnackbarCloseReason) => void
  /** How long a move stays. By default until the player closes it. */
  moveDuration?: number
  ref?: Ref<HTMLDivElement>
}

export function GearMoveNotice(props: GearMoveNoticeProps) {
  return (
    // The names of the other kind of gear may still have to load.
    <Suspense fallback={null}>
      <Notice {...props} />
    </Suspense>
  )
}

function Notice({
  notice,
  onUndo,
  onClose,
  moveDuration,
  ref,
}: GearMoveNoticeProps) {
  const { t } = useTranslation('ui')
  const { lines } = useGearMoveText(notice.kind)
  const { move, result } = notice
  return (
    <Snackbar
      ref={ref}
      key={result ?? notice.kind + move.moved.id + move.moved.location}
      open
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      autoHideDuration={move ? (moveDuration ?? null) : 4000}
      onClose={(_, reason) => {
        if (reason !== 'clickaway') onClose(reason)
      }}
    >
      <Alert
        severity={
          result === 'failed'
            ? 'error'
            : result === 'stale'
              ? 'warning'
              : 'success'
        }
        onClose={() => onClose()}
        action={
          move && (
            <>
              <Button
                size="small"
                variant="text"
                color="inherit"
                sx={{ minHeight: 44, fontWeight: 700 }}
                onClick={onUndo}
              >
                {t('gearMove.undo')}
              </Button>
              {!moveDuration && (
                <IconButton
                  aria-label={t('close')}
                  color="inherit"
                  sx={{ width: 44, height: 44 }}
                  onClick={() => onClose()}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              )}
            </>
          )
        }
        sx={{
          alignItems: 'center',
          bgcolor: 'contentNormal.main',
          color: 'text.primary',
        }}
      >
        {lines(notice).map((line) => (
          <div key={line}>{line}</div>
        ))}
      </Alert>
    </Snackbar>
  )
}
