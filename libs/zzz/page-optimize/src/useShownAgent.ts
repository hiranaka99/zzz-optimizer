import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
import { allCharacterKeys } from '@genshin-optimizer/zzz/consts'
import { useCharacter, useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { optimizeAddress } from '@genshin-optimizer/zzz/util'
import { useEffect, useEffectEvent, useRef } from 'react'
import { useLocation, useMatch, useNavigate } from 'react-router-dom'

/** Opens the Agent choice, even if there is an Agent to go on to. */
export const chooseAgentState = { chooseAgent: true }

/**
 * The Agent in the address, whether they are in the roster, and whether the
 * address has a name that is no Agent's. The address without a name goes on to
 * the Agent used last, or has no Agent to show.
 */
export function useShownAgent() {
  const { database } = useDatabaseContext()
  const navigate = useNavigate()
  const { state } = useLocation()
  const named = useMatch('/optimize/*')?.params['*']?.replace(/\/+$/, '')
  const lastUsed = useDataEntryBase(database.dbMeta, (meta) => meta.optCharKey)
  const agent = named
    ? allCharacterKeys.find((key) => key === named)
    : state?.chooseAgent
      ? undefined
      : lastUsed
  const shown = useCharacter(agent)?.key

  // The page already shows this Agent, so it keeps its open tab and search.
  useEffect(() => {
    if (!named && shown) navigate(optimizeAddress(shown), { replace: true })
  }, [named, shown, navigate])

  // Only opening an address asks to add the Agent. If a new database, or another
  // tab that deleted them, takes them off the page, go on to another Agent.
  const before = useRef({ database, shown })
  useEffect(() => {
    const { database: last, shown: lastShown } = before.current
    before.current = { database, shown }
    if (
      agent &&
      agent === named &&
      !shown &&
      database !== last &&
      (database.dbIndex !== last.dbIndex || lastShown === agent)
    )
      navigate(optimizeAddress(), { replace: true })
  }, [database, agent, named, shown, navigate])

  // Each save makes other tabs load the database again. Don't answer that with
  // another save, or two tabs with different Agents would never come to rest.
  const remember = useEffectEvent(() => {
    if (shown && shown !== lastUsed) database.dbMeta.set({ optCharKey: shown })
  })
  useEffect(() => remember(), [shown, database.dbIndex])

  return {
    agent: named ? agent : shown,
    owned: !!shown,
    unknown: !!named && !agent,
  }
}
