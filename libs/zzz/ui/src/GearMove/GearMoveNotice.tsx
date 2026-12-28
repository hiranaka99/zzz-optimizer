import CloseIcon from '@mui/icons-material/Close'
import { Button, IconButton, type SnackbarCloseReason } from '@mui/material'
import { type Ref, Suspense } from 'react'
import { useTranslation } from 'react-i18next'
import { NoticeSnackbar, undoButtonProps } from '../Components/NoticeSnackbar'
import type { GearNotice } from './useGearMove'
import { noticeSeverity, useGearMoveText } from './useGearMoveText'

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
    <NoticeSnackbar
      ref={ref}
      key={result ?? notice.kind + move.moved.id + move.moved.location}
      autoHideDuration={move ? (moveDuration ?? null) : 4000}
      severity={noticeSeverity(notice)}
      onClose={onClose}
      action={
        move && (
          <>
            <Button size="small" {...undoButtonProps} onClick={onUndo}>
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
    >
      {lines(notice).map((line) => (
        <div key={line}>{line}</div>
      ))}
    </NoticeSnackbar>
  )
}
