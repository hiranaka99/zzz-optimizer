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
import { Box } from '@mui/material'

import { lazy, Suspense, useCallback, useState } from 'react'

const DupModal = lazy(() =>
  import('./DupModal.js').then(({ DupModal }) => ({ default: DupModal }))
)

export default function PageDiscs() {
  const [disc, setDisc] = useState<Partial<ICachedDisc>>({})
  const [show, onOpen, onClose] = useBoolState()
  const [showDup, onShowDup, onHideDup] = useBoolState(false)
  const { database } = useDatabaseContext()
  const locked = useInventoryLocked()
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
        <DiscInventory onAdd={onAddNew} onEdit={onEdit} onShowDup={onShowDup} />
      </Box>
    </DiscEditorSnackbarProvider>
  )
}
