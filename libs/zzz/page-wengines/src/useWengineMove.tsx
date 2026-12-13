import type { LocationKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import { Alert, Box, Button, Snackbar } from '@mui/material'
import { type RefObject, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

type Move = {
  database: ZzzDatabase
  from: LocationKey
  moved: ICachedWengine
  displacedId: string
  source: Element | null
}

function undoMove({ database, from, moved, displacedId }: Move) {
  // Compare assignments only. A later lock or level edit must survive Undo.
  const { wengines, chars } = database
  if (
    wengines.get(moved.id)?.location !== moved.location ||
    (displacedId && wengines.get(displacedId)?.location !== from) ||
    (moved.location &&
      chars.get(moved.location)?.equippedWengine !== moved.id) ||
    (from && chars.get(from)?.equippedWengine !== displacedId)
  )
    return false

  // From inventory, re-equip the old occupant to send the new one back.
  // Otherwise the data manager handles the swap when restoring the source.
  return displacedId && !from
    ? wengines.set(displacedId, { location: moved.location })
    : wengines.set(moved.id, { location: from })
}

export function useWengineMove(
  searchInput: RefObject<HTMLInputElement | null>
) {
  const { database } = useDatabaseContext()
  const locked = useInventoryLocked()
  const { t } = useTranslation([
    'page_wengine',
    'wengineNames_gen',
    'charNames_gen',
    'common',
  ])
  const [notice, setNotice] = useState<Move | 'undone' | 'stale'>()
  if (locked && notice) setNotice(undefined)
  const saveWengine = useCallback(
    (draft: ICachedWengine) => {
      const { location } = draft
      const original = database.wengines.get(draft.id)
      const from = original?.location ?? ''
      const displacedId =
        (location && database.chars.get(location)?.equippedWengine) ?? ''
      if (draft.id && (!original || !database.wengines.set(draft.id, draft)))
        return
      const id = draft.id || database.wengines.new(draft)
      const moved = database.wengines.get(id)
      if (!moved) return
      if (from !== moved.location)
        setNotice({
          database,
          from,
          moved,
          displacedId,
          source: document.activeElement?.closest('li[aria-posinset]') ?? null,
        })
      return id
    },
    [database]
  )
  const moveWengine = useCallback(
    (id: string, location: LocationKey) => {
      const original = database.wengines.get(id)
      if (original) saveWengine({ ...original, location })
    },
    [database, saveWengine]
  )

  const move = typeof notice === 'object' ? notice : undefined
  useEffect(() => {
    if (!move) return
    // IDs can be reused even before React renders the removal.
    return move.database.wengines.followAny((id, reason) => {
      if (
        reason === 'remove' &&
        (id === move.moved.id || id === move.displacedId)
      )
        setNotice(undefined)
    })
  }, [move])
  // A move result can also be displayed within a persistent addition notice.
  useEffect(() => {
    if (typeof notice !== 'string') return
    const timeout = window.setTimeout(() => setNotice(undefined), 4000)
    return () => window.clearTimeout(timeout)
  }, [notice])
  function restore(move: Move) {
    setNotice(undoMove(move) ? 'undone' : 'stale')
    const source =
      move.source?.isConnected &&
      move.source.querySelector<HTMLInputElement>('[role="combobox"]')
    if (source) source.focus()
    else searchInput.current?.focus({ preventScroll: true })
  }
  const undo =
    move && move.database === database
      ? {
          id: move.moved.id,
          owner: move.moved.location
            ? t(`charNames_gen:${move.moved.location}`)
            : t('common:inventory'),
          dismiss: () => setNotice(undefined),
          run: () => restore(move),
          button: (separate = false) => (
            <Button
              variant="text"
              color="inherit"
              sx={{ minHeight: 44, fontWeight: 700 }}
              aria-keyshortcuts="Alt+U"
              onClick={() => restore(move)}
            >
              {t(separate ? 'move.undoMove' : 'move.undo')}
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
      : undefined
  const summary =
    typeof notice === 'string'
      ? t(`move.${notice}`)
      : move &&
        undo &&
        t('move.summary', {
          name: t(`wengineNames_gen:${move.moved.key}`),
          owner: undo.owner,
        })
  const severity: 'success' | 'warning' =
    notice === 'stale' ? 'warning' : 'success'
  const moveNotice = summary && (
    <Snackbar
      open
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      autoHideDuration={null}
      onClose={(_, reason) => {
        if (reason !== 'clickaway') setNotice(undefined)
      }}
    >
      <Alert
        severity={severity}
        onClose={() => setNotice(undefined)}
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
