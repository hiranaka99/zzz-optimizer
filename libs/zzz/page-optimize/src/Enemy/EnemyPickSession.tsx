import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  defaultTeam,
  getTeamEnemy,
  type TeamEnemy,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  pickEnemy,
  useDatabaseContext,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import { Alert, Button, Snackbar } from '@mui/material'
import {
  createContext,
  type ReactNode,
  useCallback,
  useEffect,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { enemyPickerId } from '../optimizeSections'
import type { EnemyOption } from './EnemyOption'
import { addRecentEnemy } from './recentEnemies'

type LastPick = {
  database: ZzzDatabase
  characterKey: CharacterKey
  name: string
  before: TeamEnemy
  after: TeamEnemy
}

const same = (a: TeamEnemy | undefined, b: TeamEnemy) =>
  JSON.stringify(a) === JSON.stringify(b)
const savedEnemy = ({ database, characterKey }: LastPick) => {
  const team = database.teams.get(characterKey)
  return team && getTeamEnemy(team)
}

/** Fills in the values of an enemy for the Agent of the page. */
export const PickEnemyContext = createContext<(option: EnemyOption) => void>(
  () => {}
)

/**
 * Offers to undo the last pick, on both tabs. Undo is only for the squad that
 * the enemy was picked for, as long as it still has exactly that enemy. So it
 * never replaces a later edit, or the enemy of another Agent.
 */
export function EnemyPickSession({
  characterKey,
  children,
}: {
  characterKey: CharacterKey
  children: ReactNode
}) {
  const { t } = useTranslation('page_optimize')
  const { database } = useDatabaseContext()
  const enemy = useTeamSlice(characterKey, getTeamEnemy)
  const [last, setLast] = useState<LastPick>()
  const [restored, setRestored] = useState(false)
  if (
    last &&
    (last.database !== database ||
      last.characterKey !== characterKey ||
      !same(enemy, last.after))
  )
    setLast(undefined)

  const pick = useCallback(
    ({ enemy, level }: EnemyOption) => {
      const { teams } = database
      const before = getTeamEnemy(
        teams.get(characterKey) ?? defaultTeam(characterKey)
      )
      const { name } = enemy
      // An outdated tab doesn't save, and the app already shows why.
      if (!teams.setEnemy(characterKey, pickEnemy(before, enemy, level))) return
      const after = getTeamEnemy(teams.get(characterKey)!)
      // Undo keeps it there. It brings back this squad's values, and the player
      // may still want the enemy for another Agent.
      if (after.enemyPreset) addRecentEnemy(after.enemyPreset)
      setRestored(false)
      if (!same(before, after))
        setLast({ database, characterKey, name, before, after })
    },
    [database, characterKey]
  )
  const undo = (last: LastPick) => {
    setLast(undefined)
    if (!same(savedEnemy(last), last.after)) return
    if (last.database.teams.setEnemy(last.characterKey, last.before))
      setRestored(true)
  }
  // Undo takes its own button away.
  useEffect(() => {
    if (!restored) return
    document.getElementById(enemyPickerId)?.focus({ preventScroll: true })
    // The other tab hides that button.
    if (document.activeElement === document.body)
      document
        .querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')
        ?.focus()
  }, [restored])

  return (
    <PickEnemyContext.Provider value={pick}>
      {children}
      {(last || restored) && (
        <Snackbar
          // Start the time over for the second message.
          key={restored ? 'restored' : 'picked'}
          open
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          autoHideDuration={restored ? 6000 : null}
          // It would cover the list when the player opens the picker again.
          sx={{ zIndex: ({ zIndex }) => zIndex.modal - 1 }}
          onClose={(_, reason) => {
            if (reason === 'clickaway') return
            setLast(undefined)
            setRestored(false)
          }}
        >
          <Alert
            severity="success"
            onClose={() => {
              setLast(undefined)
              setRestored(false)
            }}
            sx={{
              alignItems: 'center',
              bgcolor: 'contentNormal.main',
              color: 'text.primary',
            }}
          >
            {last
              ? t('enemyPicker.picked', { name: last.name })
              : t('enemyPicker.restored')}
            {last && (
              <Button
                variant="text"
                color="inherit"
                sx={{ minHeight: 44, fontWeight: 700 }}
                onClick={() => undo(last)}
              >
                {t('enemyPicker.undo')}
              </Button>
            )}
          </Alert>
        </Snackbar>
      )}
    </PickEnemyContext.Provider>
  )
}
