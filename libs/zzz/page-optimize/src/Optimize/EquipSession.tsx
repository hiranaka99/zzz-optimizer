import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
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
import { useGearMoves } from '@genshin-optimizer/zzz/ui/gear-move'
import UndoIcon from '@mui/icons-material/Undo'
import {
  Button,
  Skeleton,
  Snackbar,
  ThemeProvider,
  Typography,
} from '@mui/material'
import {
  createContext,
  type ReactNode,
  Suspense,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { focusSelectedTab } from '../optimizeSections'
import { optimizeTheme } from '../optimizeTheme'
import { SwapList, type SwapListProps } from './SwapList'

type LastEquip = {
  change: BuildEquipChange
  build: BuildGear
  /** The build within a sentence, such as "build 1" or its saved name. */
  name: string
  /** How much better it scored than the gear it replaced, if known. */
  gain?: string
  /** Whose target that is for, if not the Agent's own. */
  targetAgent?: CharacterKey | undefined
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
  showSwaps: (swaps: SwapListProps) => void
} | null>(null)
export const EquipContext = createContext<EquipState | null>(null)

export function EquipSession({
  agent,
  children,
}: {
  agent: CharacterKey | undefined
  children: ReactNode
}) {
  const { t } = useTranslation('ui')
  const { database } = useDatabaseContext()
  const { dismiss: dismissMove } = useGearMoves()
  const [session, setSession] = useState<
    EquipState & { database: typeof database }
  >({ database })
  if (session.database !== database) setSession({ database })
  // Kept here because a sync can take the build's row, or its whole list, away.
  const [swaps, setSwaps] = useState<
    SwapListProps & {
      accountId: string | undefined
      gameIds: (string | undefined)[]
    }
  >()
  const locked = useInventoryLocked()
  if (
    swaps &&
    (!locked ||
      swaps.plan.agent !== agent ||
      swaps.accountId !== database.liveImport.accountId)
  )
    setSwaps(undefined)
  const actions = useMemo(
    () => ({
      record(last: LastEquip) {
        setSession({ database, last })
        // The build replaces what an earlier swap by hand would restore.
        dismissMove()
      },
      undo(last: LastEquip) {
        const error = undoBuildEquip(database, last.change)
        if (error) setSession({ database, last, error })
        else setSession({ database, restored: last.change.agent })
      },
      dismiss: () => setSession({ database }),
      showSwaps: (list: SwapListProps) =>
        setSwaps({
          ...list,
          accountId: database.liveImport.accountId,
          gameIds: list.plan.items.map(({ id }) =>
            database.liveImport.gameId(id)
          ),
        }),
    }),
    [database, dismissMove]
  )
  return (
    <EquipActionsContext.Provider value={actions}>
      <EquipContext.Provider value={session}>
        {/* A newly equipped W-Engine can suspend the page to load its sheet. The
            list has to stay on screen, or its changes aren't announced. */}
        <Suspense
          fallback={
            <Skeleton
              role="progressbar"
              aria-label={t('pageTitle')}
              variant="rectangular"
              width="100%"
              height="65vh"
            />
          }
        >
          {children}
        </Suspense>
        {swaps && (
          <ThemeProvider theme={optimizeTheme}>
            <SwapList {...swaps} onClose={() => setSwaps(undefined)} />
          </ThemeProvider>
        )}
      </EquipContext.Provider>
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
    if (restored) focusSelectedTab()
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
      {error && !outdated && (
        <Typography role="alert" variant="body2">
          {t(
            error === 'restore-failed'
              ? 'equipRestoreFailed'
              : error === 'failed'
                ? 'undoFailed'
                : 'undoConflict'
          )}
        </Typography>
      )}
    </>
  )
}
