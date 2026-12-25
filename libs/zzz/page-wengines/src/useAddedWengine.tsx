import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import { matchesWengineName } from '@genshin-optimizer/zzz/ui/wengine'
import { Alert, Button, Snackbar } from '@mui/material'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { useWengineMove } from './useWengineMove'

export function useAddedWengine(
  names: Record<WengineKey, string>,
  query: string,
  clearQuery: () => void,
  movement: ReturnType<typeof useWengineMove>
) {
  const { t } = useTranslation('page_wengine')
  const { database } = useDatabaseContext()
  const addButton = useRef<HTMLButtonElement>(null)
  const [notice, setNotice] = useState<{
    id: string
    kind: 'added' | 'edited'
    status: 'hidden' | 'visible' | 'reveal'
  }>()
  const noticeId = notice?.id
  useEffect(() => {
    if (!noticeId) return
    return database.wengines.follow(noticeId, (_, reason) => {
      if (reason === 'remove') setNotice(undefined)
    })
  }, [database, noticeId])
  const added = database.wengines.get(noticeId)
  const hidden = notice?.status === 'hidden'
  const announce = (id: string, kind: 'added' | 'edited' = 'added') =>
    setNotice({ id, kind, status: 'hidden' })
  const edited = notice?.kind === 'edited'
  const combined =
    added && notice?.status !== 'reveal' && movement.undo?.id === added.id
      ? movement.undo
      : undefined
  const hasMoveNotice =
    !!movement.moveNotice && (!added || notice?.status === 'reveal')
  const dismiss = () => setNotice(undefined)
  const close = () => {
    combined?.dismiss()
    dismiss()
    addButton.current?.focus({ preventScroll: true })
  }
  const target =
    added && notice && notice.status !== 'visible'
      ? {
          id: added.id,
          reveal: !hidden,
          onVisible: () => {
            if (hidden) setNotice({ ...notice, status: 'visible' })
            else dismiss()
          },
        }
      : undefined

  function show(copy: ICachedWengine) {
    if (!matchesWengineName(names[copy.key], query)) clearQuery()
    const { type, rarity } = getWengineStat(copy.key)
    const lock = copy.lock ? 'locked' : 'unlocked'
    database.displayWengine.set((filters) => ({
      specialty: include(filters.specialty, type),
      rarity: include(filters.rarity, rarity),
      locked: include(filters.locked, lock),
      showInventory: filters.showInventory || !copy.location,
      locations:
        copy.location && !filters.showEquipped
          ? include(filters.locations, copy.location)
          : filters.locations,
    }))
    if (notice) setNotice({ ...notice, status: 'reveal' })
  }
  const message = (
    <div aria-live="polite" aria-atomic="true" style={{ position: 'fixed' }}>
      {added && !target?.reveal && (
        <Snackbar
          open
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          autoHideDuration={hidden || movement.undo ? null : 4000}
          onClose={(_, reason) => {
            if (reason === 'clickaway') return
            if (reason === 'escapeKeyDown') close()
            else dismiss()
          }}
        >
          <Alert
            role="presentation"
            severity={movement.severity}
            closeText={t(
              edited ? 'inventory.dismissEdited' : 'inventory.dismissAdded'
            )}
            onClose={close}
            sx={{
              alignItems: 'center',
              bgcolor: 'contentNormal.main',
              color: 'text.primary',
            }}
          >
            <span>
              {t(edited ? 'inventory.edited' : 'inventory.added', {
                name: names[added.key],
              })}
            </span>{' '}
            {combined && t('inventory.assigned', { owner: combined.owner })}
            {combined
              ? combined.consequence && <div>{combined.consequence}</div>
              : movement.summary}
            {(hidden || movement.undo) && (
              <div>
                {hidden && (
                  <Button
                    size="small"
                    color="inherit"
                    sx={{ minHeight: 44 }}
                    onClick={() => show(added)}
                  >
                    {t(edited ? 'inventory.showEdited' : 'inventory.showAdded')}
                  </Button>
                )}
                {movement.undo?.button(!combined)}
              </div>
            )}
          </Alert>
        </Snackbar>
      )}
    </div>
  )
  return {
    addButton,
    announce,
    dismiss,
    notice: message,
    target,
    hasMoveNotice,
  }
}

function include<T>(values: T[], value: T) {
  return values.includes(value) ? values : [...values, value]
}
