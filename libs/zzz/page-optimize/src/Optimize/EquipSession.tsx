import {
  type BuildEquipChange,
  type GeneratedBuild,
  undoBuildEquip,
} from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useInventoryLocked,
} from '@genshin-optimizer/zzz/db-ui'
import UndoIcon from '@mui/icons-material/Undo'
import { Button, Typography } from '@mui/material'
import { createContext, type ReactNode, useContext, useState } from 'react'
import { useTranslation } from 'react-i18next'

type LastEquip = {
  change: BuildEquipChange
  build: GeneratedBuild
  number: number
}

type EquipState = {
  last?: LastEquip
  error?: ReturnType<typeof undoBuildEquip>
  restored?: BuildEquipChange['agent']
}

export const EquipContext = createContext<
  | (EquipState & {
      record: (equip: LastEquip) => void
      undo: () => void
    })
  | null
>(null)

export function EquipSession({ children }: { children: ReactNode }) {
  const { database } = useDatabaseContext()
  const [session, setSession] = useState<
    EquipState & { database: typeof database }
  >({ database })
  if (session.database !== database) setSession({ database })
  const { last, restored, error } = session
  function record(equip: LastEquip) {
    setSession({ database, last: equip })
  }
  function undo() {
    if (!last) return
    const error = undoBuildEquip(database, last.change)
    if (error) setSession({ database, last, error })
    else setSession({ database, restored: last.change.agent })
  }
  return (
    <EquipContext.Provider value={{ last, record, undo, restored, error }}>
      {children}
    </EquipContext.Provider>
  )
}

export function UndoEquip() {
  const { t } = useTranslation(['page_optimize', 'charNames_gen'])
  const { last, undo, restored, error } = useContext(EquipContext)!
  const locked = useInventoryLocked()
  if (restored)
    return (
      <Typography role="status" variant="body2">
        {t('undoSuccess', { agent: t(`charNames_gen:${restored}`) })}
      </Typography>
    )
  if (!last) return null
  return (
    <>
      <Button
        size="small"
        variant="outlined"
        startIcon={<UndoIcon />}
        onClick={undo}
        disabled={locked}
      >
        {t('undoEquip', {
          number: last.number,
          agent: t(`charNames_gen:${last.change.agent}`),
        })}
      </Button>
      {error && (
        <Typography role="alert" variant="body2">
          {t(error === 'failed' ? 'undoFailed' : 'undoConflict')}
        </Typography>
      )}
    </>
  )
}
