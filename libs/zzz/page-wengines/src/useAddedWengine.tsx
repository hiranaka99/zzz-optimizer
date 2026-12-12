import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import type { ICachedWengine } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { getWengineStat } from '@genshin-optimizer/zzz/stats/wengine'
import { COMMAND_BAR_BOTTOM } from '@genshin-optimizer/zzz/ui/command-bar'
import { matchesWengineName } from '@genshin-optimizer/zzz/ui/wengine'
import { Alert, Button, Snackbar } from '@mui/material'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

export function useAddedWengine(
  names: Record<WengineKey, string>,
  query: string,
  clearQuery: () => void
) {
  const { t } = useTranslation('page_wengine')
  const { database } = useDatabaseContext()
  const addButton = useRef<HTMLButtonElement>(null)
  const [notice, setNotice] = useState<{
    id: string
    status: 'hidden' | 'visible' | 'reveal'
  }>()
  const added = database.wengines.get(notice?.id)
  const hidden = notice?.status === 'hidden'
  const announce = (id: string) => setNotice({ id, status: 'hidden' })
  const dismiss = () => setNotice(undefined)
  const close = () => {
    dismiss()
    addButton.current?.focus({ preventScroll: true })
  }
  const target =
    added && notice?.status !== 'visible'
      ? {
          id: added.id,
          reveal: !hidden,
          onVisible: () => {
            if (hidden) setNotice({ id: added.id, status: 'visible' })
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
    setNotice({ id: copy.id, status: 'reveal' })
  }
  const message = (
    <div aria-live="polite" aria-atomic="true" style={{ position: 'fixed' }}>
      {added && !target?.reveal && (
        <Snackbar
          open
          anchorOrigin={{
            vertical: added.location ? 'top' : 'bottom',
            horizontal: 'right',
          }}
          sx={
            added.location ? { '&&': { top: COMMAND_BAR_BOTTOM } } : undefined
          }
          autoHideDuration={hidden ? null : 4000}
          onClose={(_, reason) => {
            if (reason === 'clickaway') return
            if (reason === 'escapeKeyDown') close()
            else dismiss()
          }}
        >
          <Alert
            role="presentation"
            severity="success"
            closeText={t('inventory.dismissAdded')}
            onClose={close}
            sx={{
              alignItems: 'center',
              bgcolor: 'contentNormal.main',
              color: 'text.primary',
            }}
          >
            {t('inventory.added', { name: names[added.key] })}
            {hidden && (
              <Button
                size="small"
                color="inherit"
                sx={{ ml: 1, minHeight: 44 }}
                onClick={() => show(added)}
              >
                {t('inventory.showAdded')}
              </Button>
            )}
          </Alert>
        </Snackbar>
      )}
    </div>
  )
  return { addButton, announce, dismiss, notice: message, target }
}

function include<T>(values: T[], value: T) {
  return values.includes(value) ? values : [...values, value]
}
