import {
  type BuildEquipChange,
  type BuildGear,
  undoBuildEquip,
} from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useInventoryLocked,
  useOutdated,
} from '@genshin-optimizer/zzz/db-ui'
import UndoIcon from '@mui/icons-material/Undo'
import { Button, Snackbar, Typography } from '@mui/material'
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

type LastEquip = {
  change: BuildEquipChange
  build: BuildGear
  /** The build within a sentence, such as "build 1" or its saved name. */
  name: string
  /** How much better it scored than the gear it replaced, if known. */
  gain?: string
}

type EquipState = {
  last?: LastEquip
  error?: ReturnType<typeof undoBuildEquip>
  restored?: BuildEquipChange['agent']
}

export const EquipActionsContext = createContext<{
  record: (equip: LastEquip) => void
  undo: (last: LastEquip) => void
  dismiss: () => void
} | null>(null)
export const EquipContext = createContext<EquipState | null>(null)

export function EquipSession({ children }: { children: ReactNode }) {
  const { database } = useDatabaseContext()
  const [session, setSession] = useState<
    EquipState & { database: typeof database }
  >({ database })
  if (session.database !== database) setSession({ database })
  const actions = useMemo(
    () => ({
      record(last: LastEquip) {
        setSession({ database, last })
      },
      undo(last: LastEquip) {
        const error = undoBuildEquip(database, last.change)
        if (error) setSession({ database, last, error })
        else setSession({ database, restored: last.change.agent })
      },
      dismiss: () => setSession({ database }),
    }),
    [database]
  )
  return (
    <EquipActionsContext.Provider value={actions}>
      <EquipContext.Provider value={session}>{children}</EquipContext.Provider>
    </EquipActionsContext.Provider>
  )
}

export function UndoEquip() {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { last, restored, error } = useContext(EquipContext)!
  const { undo, dismiss } = useContext(EquipActionsContext)!
  const locked = useInventoryLocked()
  const outdated = useOutdated()
  // Undo takes its own button away. Stay in the same bar.
  useEffect(() => {
    if (restored && document.activeElement === document.body)
      document
        .querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
        ?.focus()
  }, [restored])
  if (restored)
    return (
      <Snackbar
        open
        autoHideDuration={6000}
        onClose={(_, reason) => reason === 'timeout' && dismiss()}
        message={t('undoSuccess', { agent: t(`charNames_gen:${restored}`) })}
        slotProps={{ content: { role: 'status' } }}
      />
    )
  if (!last) return null
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        startIcon={<UndoIcon />}
        onClick={() => undo(last)}
        disabled={locked}
        sx={{ minHeight: { xs: 44, sm: 32 } }}
      >
        {t('undoEquip', {
          name: last.name,
          agent: t(`charNames_gen:${last.change.agent}`),
        })}
      </Button>
      {/* The app already shows why an outdated tab doesn't save. */}
      {error && !outdated && (
        <Typography role="alert" variant="body2">
          {t(error === 'failed' ? 'undoFailed' : 'undoConflict')}
        </Typography>
      )}
    </>
  )
}
