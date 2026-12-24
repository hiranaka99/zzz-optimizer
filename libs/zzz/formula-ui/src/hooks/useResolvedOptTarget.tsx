import {
  getMainCharacterKey,
  getTeamTarget,
  type Team,
  teamCharacterKeys,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useStableTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
} from 'react'
import { moveTargetHits, resolveOptTarget } from '../agentCalculator'
import { useCharCatalogRows } from './useCharCatalogRows'
import { useZzzCalcContext } from './useZzzCalcContext'

const savedHits = (team: Team) => getTeamTarget(team).hits

/**
 * Keep the saved hits, but only offer a search tag for a live dimension.
 * Without a saved target, use the Agent's recommended one. It isn't saved, so
 * the team follows later corrections until the player chooses a target.
 */
function useTeamOptTarget(team: Team) {
  const { database } = useDatabaseContext()
  const key = getMainCharacterKey(team)
  const calc = useZzzCalcContext()
  const saved = useStableTeamSlice(team, savedHits)
  const members = useStableTeamSlice(team, teamCharacterKeys)
  const chosen = useMemo(
    () => (calc ? moveTargetHits(saved, calc, members) : saved),
    [saved, calc, members]
  )
  // Decide once, so that later settings don't move the target again. But don't
  // drop one of several hits for good without a word.
  useLayoutEffect(() => {
    if (chosen === saved) return
    if (saved.length > 1 && chosen.length < saved.length) return
    database.teams.setTargetHits(key, chosen)
  }, [chosen, saved, database, key])
  const { rows, statRows } = useCharCatalogRows(key, calc)
  return useMemo(
    () => ({ ...resolveOptTarget(key, chosen, rows), statRows }),
    [key, chosen, rows, statRows]
  )
}

export const ResolvedOptTargetContext = createContext<ReturnType<
  typeof useTeamOptTarget
> | null>(null)

/** Resolve once against the equipped calculator, above any build previews. */
export function ResolvedOptTargetProvider({
  team,
  children,
}: {
  team: Team
  children: ReactNode
}) {
  const target = useTeamOptTarget(team)
  return (
    <ResolvedOptTargetContext.Provider value={target}>
      {children}
    </ResolvedOptTargetContext.Provider>
  )
}

/**
 * Resolves the target again, for the build whose calculator is around it. Its
 * gear can enable a hit that is inactive with the equipped gear.
 */
export function BuildOptTargetProvider({ children }: { children: ReactNode }) {
  const { list, recommended } = useResolvedOptTarget()
  const key = useCharacterContext()!.key
  const { rows, statRows } = useCharCatalogRows(key, useZzzCalcContext())
  const target = useMemo(
    () => ({
      ...resolveOptTarget(key, recommended ? [] : list, rows),
      statRows,
    }),
    [key, list, recommended, rows, statRows]
  )
  return (
    <ResolvedOptTargetContext.Provider value={target}>
      {children}
    </ResolvedOptTargetContext.Provider>
  )
}

export function useResolvedOptTarget() {
  const target = useContext(ResolvedOptTargetContext)
  if (!target) throw new Error('Missing ResolvedOptTargetProvider')
  return target
}
