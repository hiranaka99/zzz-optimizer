import { useBoolState } from '@genshin-optimizer/common/react-util'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import '@genshin-optimizer/zzz/i18n/routes'
import { DiscInventory } from '@genshin-optimizer/zzz/ui/disc'
import {
  DiscEditor,
  DiscEditorSnackbarProvider,
} from '@genshin-optimizer/zzz/ui/disc-editor'
import ChecklistIcon from '@mui/icons-material/Checklist'
import { Box, Button } from '@mui/material'

import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SelectionBar } from './SelectionBar'

const noDiscs: ReadonlySet<string> = new Set()

const DupModal = lazy(() =>
  import('./DupModal.js').then(({ DupModal }) => ({ default: DupModal }))
)

export default function PageDiscs() {
  const [disc, setDisc] = useState<Partial<ICachedDisc>>({})
  const [show, onOpen, onClose] = useBoolState()
  const [showDup, onShowDup, onHideDup] = useBoolState(false)
  const { database } = useDatabaseContext()
  const locked = useInventoryLocked()
  const { t } = useTranslation('disc')
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState(noDiscs)
  const onSelect = useCallback((id: string, checked: boolean) => {
    setSelected((old) => {
      if (old.has(id) === checked) return old
      const next = new Set(old)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  // A new disc can get the ID of a deleted one.
  useEffect(
    () =>
      database.discs.followAny((id, reason) => {
        if (reason === 'remove') onSelect(id, false)
      }),
    [database, onSelect]
  )
  if (locked && show) onClose()
  const onAddNew = useCallback(() => {
    setDisc({})
    onOpen()
  }, [onOpen])
  const onEdit = useCallback(
    (id: string) => {
      const disc = database.discs.get(id)
      if (disc) {
        setDisc(disc)
        onOpen()
      }
    },
    [database.discs, onOpen]
  )

  return (
    <DiscEditorSnackbarProvider>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
          mb: 1,
        }}
      >
        <Suspense fallback={false}>
          {!locked && (
            <DiscEditor
              disc={disc}
              allowEmpty
              allowUpload
              show={show}
              onClose={onClose}
              onShow={onOpen}
              cancelEdit={() => setDisc({})}
            />
          )}
        </Suspense>

        <Suspense fallback={false}>
          {showDup && (
            <DupModal show onHide={onHideDup} setDiscToEdit={onEdit} />
          )}
        </Suspense>
        <DiscInventory
          onAdd={onAddNew}
          onEdit={onEdit}
          onShowDup={onShowDup}
          actions={
            <Button
              size="small"
              color="secondary"
              variant={selecting ? 'outlined' : 'text'}
              aria-pressed={selecting}
              onClick={() => {
                setSelecting(!selecting)
                setSelected(noDiscs)
              }}
              startIcon={<ChecklistIcon />}
            >
              {t('selection.start')}
            </Button>
          }
          selection={selecting ? { ids: selected, onSelect } : undefined}
          selectionBar={
            selecting && (
              <SelectionBar
                selected={selected}
                onClear={() => setSelected(noDiscs)}
              />
            )
          }
        />
      </Box>
    </DiscEditorSnackbarProvider>
  )
}
