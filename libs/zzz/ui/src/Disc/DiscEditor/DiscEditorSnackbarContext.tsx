import { Alert, Snackbar } from '@mui/material'
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { GearMoveContext, GearMoveProvider } from '../../GearMove'
import { DISC_MOVE_DURATION_MS } from '../useDiscMove'

const messageKeys = {
  added: 'editor.discAdded',
  updated: 'editor.discUpdated',
  duplicate: 'editor.dupeDisc',
  removed: 'editor.discRemoved',
} as const

export type DiscEditorSnackbarKind = keyof typeof messageKeys
type SnackbarItem = { id: number; kind: DiscEditorSnackbarKind }

const DiscEditorSnackbarContext = createContext<
  ((kind: DiscEditorSnackbarKind) => void) | null
>(null)

export function DiscEditorSnackbarProvider({
  children,
}: {
  children: ReactNode
}) {
  const { t } = useTranslation('disc')
  const snackbarIdRef = useRef(0)
  const [snackbars, setSnackbars] = useState<SnackbarItem[]>([])

  const pushSnackbar = useCallback((kind: DiscEditorSnackbarKind) => {
    const item = { id: ++snackbarIdRef.current, kind }
    setSnackbars((prev) => [...prev, item])
  }, [])

  function dismiss(id: number) {
    setSnackbars((prev) => prev.filter((item) => item.id !== id))
  }

  const editor = (
    <DiscEditorSnackbarContext.Provider value={pushSnackbar}>
      {children}
      {snackbars.map((item, index) => (
        <Snackbar
          key={item.id}
          open
          autoHideDuration={4000}
          onClose={(_, reason) => {
            if (reason === 'clickaway') return
            dismiss(item.id)
          }}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
          sx={{ bottom: (theme) => theme.spacing(2 + index * 7) }}
        >
          <Alert
            onClose={() => dismiss(item.id)}
            severity={item.kind === 'duplicate' ? 'warning' : 'success'}
            variant="filled"
            sx={{ width: '100%' }}
          >
            {t(messageKeys[item.kind])}
          </Alert>
        </Snackbar>
      ))}
    </DiscEditorSnackbarContext.Provider>
  )
  // The Agent editor already shows a message for all of its gear.
  return useContext(GearMoveContext) ? (
    editor
  ) : (
    <GearMoveProvider moveDuration={DISC_MOVE_DURATION_MS}>
      {editor}
    </GearMoveProvider>
  )
}

export function useDiscEditorSnackbar() {
  const pushSnackbar = useContext(DiscEditorSnackbarContext)
  if (!pushSnackbar) {
    throw new Error(
      'useDiscEditorSnackbar must be used within DiscEditorSnackbarProvider'
    )
  }
  return pushSnackbar
}
