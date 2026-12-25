import { useDataEntryBase } from '@genshin-optimizer/common/database-ui'
import { useCharacter, useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { agentInAddress, optimizeAddress } from '@genshin-optimizer/zzz/util'
import { useEffect, useEffectEvent, useRef } from 'react'
import { useLocation, useMatch, useNavigate } from 'react-router-dom'

/**
 * Opens the Agent choice, even if there is an Agent to go on to. The history
 * outlives a reload, which should go on to them, so it names this document.
 */
export const chooseAgentState = () => ({ chooseAgent: performance.timeOrigin })

/**
 * The Agent in the address, or null for a name that is no Agent's, and whether
 * they are in the roster. The address without a name goes on to the Agent used
 * last, or has no Agent to show.
 */
export function useShownAgent() {
  const { database } = useDatabaseContext()
  const navigate = useNavigate()
  const { state } = useLocation()
  const named = agentInAddress(useMatch('/optimize/*')?.params['*'])
  const lastUsed = useDataEntryBase(database.dbMeta, (meta) => meta.optCharKey)
  const choosing = state?.chooseAgent === performance.timeOrigin
  const agent = named === undefined && !choosing ? lastUsed : named
  const shown = useCharacter(agent ?? undefined)?.key

  // The page already shows this Agent, so it keeps its open tab and search.
  useEffect(() => {
    if (named === undefined && shown)
      navigate(optimizeAddress(shown), { replace: true })
  }, [named, shown, navigate])

  // Only opening an address asks to add the Agent. If a new database, or another
  // tab that deleted them, takes them off the page, go on to another Agent.
  const before = useRef({ database, shown })
  useEffect(() => {
    const { database: last, shown: lastShown } = before.current
    before.current = { database, shown }
    if (
      named &&
      !shown &&
      database !== last &&
      (database.dbIndex !== last.dbIndex || lastShown === named)
    )
      navigate(optimizeAddress(), { replace: true })
  }, [database, named, shown, navigate])

  // Another tab opening a different Agent updates `lastUsed`. Don't answer that
  // with another save, or two tabs with different Agents would never come to rest.
  const remember = useEffectEvent(() => {
    if (shown && shown !== lastUsed) database.dbMeta.set({ optCharKey: shown })
  })
  useEffect(() => remember(), [shown, database.dbIndex])

  return { agent: named === undefined ? shown : named, owned: !!shown }
}
