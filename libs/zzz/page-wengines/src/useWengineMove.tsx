import type { LocationKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine } from '@genshin-optimizer/zzz/db'
import {
  useGearMove,
  useGearMoveText,
} from '@genshin-optimizer/zzz/ui/gear-move'
import { Alert, Box, Button, Snackbar } from '@mui/material'
import { type RefObject, useCallback, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

export function useWengineMove(
  searchInput: RefObject<HTMLInputElement | null>
) {
  const { t } = useTranslation('page_wengine')
  const { lines, consequence, ownerText } = useGearMoveText('wengines')
  const { notice, saveWengine: save, undo: undoMove, dismiss } = useGearMove()
  // The row that the last move was made from.
  const source = useRef<Element | null>(null)
  const saveWengine = useCallback(
    (draft: ICachedWengine) => {
      const row = document.activeElement?.closest('li[aria-posinset]') ?? null
      const { status, id } = draft.id
        ? save(draft.id, draft)
        : save(undefined, draft)
      if (status === 'moved') source.current = row
      return id
    },
    [save]
  )
  const moveWengine = useCallback(
    (id: string, location: LocationKey) => {
      const row = document.activeElement?.closest('li[aria-posinset]') ?? null
      if (save(id, { location }).status === 'moved') source.current = row
    },
    [save]
  )

  const result = notice?.result
  // A move result can also be displayed within a persistent addition notice.
  useEffect(() => {
    if (!result) return
    const timeout = window.setTimeout(dismiss, 4000)
    return () => window.clearTimeout(timeout)
  }, [result, dismiss])
  function restore() {
    undoMove()
    const picker =
      source.current?.isConnected &&
      source.current.querySelector<HTMLInputElement>('[role="combobox"]')
    if (picker) picker.focus()
    else searchInput.current?.focus({ preventScroll: true })
  }
  const move = notice?.move
  const undo = move && {
    id: move.moved.id,
    owner: ownerText(move.moved.location),
    /** What the move did to the gear of others, if anything. */
    consequence: consequence(move),
    dismiss,
    run: restore,
    button: (separate = false) => (
      <Button
        variant="text"
        color="inherit"
        sx={{ minHeight: 44, fontWeight: 700 }}
        aria-keyshortcuts="Alt+U"
        onClick={restore}
      >
        {t(separate ? 'move.undoMove' : 'ui:gearMove.undo')}
        <Box
          component="kbd"
          aria-hidden
          sx={{
            display: { xs: 'none', sm: 'inline' },
            ml: 1,
            fontSize: 12,
          }}
        >
          Alt+U
        </Box>
      </Button>
    ),
  }
  const summary =
    notice && lines(notice).map((line) => <div key={line}>{line}</div>)
  const severity: 'success' | 'warning' | 'error' =
    result === 'failed' ? 'error' : result === 'stale' ? 'warning' : 'success'
  const moveNotice = summary && (
    <Snackbar
      open
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      autoHideDuration={null}
      onClose={(_, reason) => {
        if (reason !== 'clickaway') dismiss()
      }}
    >
      <Alert
        severity={severity}
        onClose={dismiss}
        sx={{
          alignItems: 'center',
          bgcolor: 'contentNormal.main',
          color: 'text.primary',
        }}
      >
        {summary}
        {undo?.button()}
      </Alert>
    </Snackbar>
  )
  return { moveWengine, saveWengine, moveNotice, undo, summary, severity }
}
