import { Alert, Snackbar } from '@mui/material'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { useDiscMove } from '../useDiscMove'

export type DiscEditorSnackbarKind =
  | 'added'
  | 'updated'
  | 'duplicate'
  | 'removed'

type SnackbarItem = { id: number; kind: DiscEditorSnackbarKind }

type DiscEditorSnackbarContextValue = {
  pushSnackbar: (kind: DiscEditorSnackbarKind) => void
  saveDisc: ReturnType<typeof useDiscMove>['saveDisc']
  setMoveContainer: (node: HTMLDivElement | null) => void
}

const DiscEditorSnackbarContext =
  createContext<DiscEditorSnackbarContextValue | null>(null)

function snackbarMessage(
  kind: DiscEditorSnackbarKind,
  t: (key: string) => string
) {
  switch (kind) {
    case 'added':
      return t('editor.discAdded')
    case 'updated':
      return t('editor.discUpdated')
    case 'duplicate':
      return t('editor.dupeDisc')
    case 'removed':
      return t('editor.discRemoved')
  }
}

function DiscEditorSnackbarStack({
  snackbars,
  onDismiss,
}: {
  snackbars: SnackbarItem[]
  onDismiss: (id: number) => void
}) {
  const { t } = useTranslation('disc')

  return (
    <>
      {snackbars.map((item, index) => (
        <Snackbar
          key={item.id}
          open
          autoHideDuration={4000}
          onClose={(_, reason) => {
            if (reason === 'clickaway') return
            onDismiss(item.id)
          }}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
          sx={{ bottom: (theme) => theme.spacing(2 + index * 7) }}
        >
          <Alert
            onClose={() => onDismiss(item.id)}
            severity={item.kind === 'duplicate' ? 'warning' : 'success'}
            variant="filled"
            sx={{ width: '100%' }}
          >
            {snackbarMessage(item.kind, t)}
          </Alert>
        </Snackbar>
      ))}
    </>
  )
}

export function DiscEditorSnackbarProvider({
  children,
}: {
  children: ReactNode
}) {
  const snackbarIdRef = useRef(0)
  const [snackbars, setSnackbars] = useState<SnackbarItem[]>([])
  const { saveDisc, moveNotice } = useDiscMove()
  const [moveContainer, setMoveContainer] = useState<HTMLDivElement | null>(
    null
  )

  const pushSnackbar = useCallback((kind: DiscEditorSnackbarKind) => {
    snackbarIdRef.current += 1
    setSnackbars((prev) => [...prev, { id: snackbarIdRef.current, kind }])
  }, [])

  const dismissSnackbar = useCallback((id: number) => {
    setSnackbars((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const value = useMemo(
    () => ({ pushSnackbar, saveDisc, setMoveContainer }),
    [pushSnackbar, saveDisc]
  )

  return (
    <DiscEditorSnackbarContext.Provider value={value}>
      {children}
      {/* Keep Undo inside the dialog's focus trap while it is open. The
          character equipment grid closes the dialog on save. */}
      {moveContainer && moveNotice
        ? createPortal(moveNotice, moveContainer)
        : moveNotice}
      <DiscEditorSnackbarStack
        snackbars={snackbars}
        onDismiss={dismissSnackbar}
      />
    </DiscEditorSnackbarContext.Provider>
  )
}

export function useDiscEditorSnackbar() {
  const ctx = useContext(DiscEditorSnackbarContext)
  if (!ctx) {
    throw new Error(
      'useDiscEditorSnackbar must be used within DiscEditorSnackbarProvider'
    )
  }
  return ctx
}
