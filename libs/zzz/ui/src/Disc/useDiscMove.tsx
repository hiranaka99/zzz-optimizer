import type { LocationKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import type { IDisc } from '@genshin-optimizer/zzz/zood'
import { Alert, Button, Snackbar } from '@mui/material'
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

type Move = {
  database: ZzzDatabase
  from: LocationKey
  moved: ICachedDisc
  displaced: ICachedDisc | undefined
}

function undoMove({ database, moved, displaced, from }: Move) {
  // Records are immutable. Never overwrite a later edit or an occupant that
  // arrived after the move, including a change hidden by inventory filters.
  if (
    database.discs.get(moved.id) !== moved ||
    (displaced && database.discs.get(displaced.id) !== displaced) ||
    (from &&
      database.chars.get(from)?.equippedDiscs[moved.slotKey] !==
        (displaced?.id ?? ''))
  )
    return false

  // The data manager swaps both sides when setting an occupied slot. When
  // the source was Inventory, re-equip the old occupant to reverse the swap.
  return displaced && !from
    ? database.discs.set(displaced.id, { location: moved.location })
    : database.discs.set(moved.id, { location: from })
}

export function useDiscMove() {
  const { database } = useDatabaseContext()
  const locked = useInventoryLocked()
  const { t } = useTranslation([
    'disc',
    'discNames_gen',
    'charNames_gen',
    'common',
  ])
  const [notice, setNotice] = useState<Move | 'undone' | 'stale' | 'failed'>()
  if (locked && notice) setNotice(undefined)

  // Only a save that actually changes equipment needs an Undo action.
  const saveDisc = useCallback(
    (...args: [string, Partial<IDisc>] | [undefined, IDisc]) => {
      const [id, changes] = args
      function failed() {
        setNotice('failed')
        return 'failed' as const
      }
      const original = database.discs.get(id)
      if (id !== undefined && !original) return failed()
      const from = original?.location ?? ''
      const slot = original?.slotKey ?? changes.slotKey
      const target = changes.location
      const replacedId =
        target && slot && database.chars.get(target)?.equippedDiscs[slot]
      let savedId: string
      if (id === undefined) savedId = database.discs.new(changes)
      else {
        if (!database.discs.set(id, changes)) return failed()
        savedId = id
      }
      const moved = database.discs.get(savedId)
      if (!moved) return failed()
      if (moved.location === from) return 'saved'
      setNotice({
        database,
        from,
        moved,
        displaced: database.discs.get(replacedId),
      })
      return 'moved'
    },
    [database]
  )

  const moveDisc = useCallback(
    (id: string, location: LocationKey) => {
      saveDisc(id, { location })
    },
    [saveDisc]
  )

  function summary(disc: ICachedDisc) {
    return t('move.summary', {
      set: t(`discNames_gen:${disc.setKey}`),
      slot: disc.slotKey,
      level: disc.level,
      owner: disc.location
        ? t(`charNames_gen:${disc.location}`)
        : t('common:inventory'),
    })
  }
  const move = typeof notice === 'object' ? notice : undefined
  const moveNotice = notice && (!move || move.database === database) && (
    <Snackbar
      key={
        typeof notice === 'string'
          ? notice
          : notice.moved.id + notice.moved.location
      }
      open
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      autoHideDuration={move ? 10000 : 4000}
      onClose={(_, reason) => {
        if (reason !== 'clickaway') setNotice(undefined)
      }}
    >
      <Alert
        severity={
          notice === 'failed'
            ? 'error'
            : notice === 'stale'
              ? 'warning'
              : 'success'
        }
        onClose={() => setNotice(undefined)}
        action={
          move && (
            <Button
              size="small"
              variant="text"
              color="inherit"
              sx={{ minHeight: 44, fontWeight: 700 }}
              onClick={() => setNotice(undoMove(move) ? 'undone' : 'stale')}
            >
              {t('move.undo')}
            </Button>
          )
        }
        sx={{
          alignItems: 'center',
          bgcolor: 'contentNormal.main',
          color: 'text.primary',
        }}
      >
        {typeof notice === 'string' ? (
          t(`move.${notice}`)
        ) : (
          <>
            <div>{summary(notice.moved)}</div>
            {notice.displaced && <div>{summary(notice.displaced)}</div>}
          </>
        )}
      </Alert>
    </Snackbar>
  )
  return { moveDisc, saveDisc, moveNotice }
}
