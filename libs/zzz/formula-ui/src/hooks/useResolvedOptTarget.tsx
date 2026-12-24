import {
  getMainCharacterKey,
  getTeamFrame0,
  type Team,
  teamCharacterKeys,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useStableTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import { moveCombinedAbloomTarget } from '@genshin-optimizer/zzz/formula'
import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
} from 'react'
import { resolveOptTarget } from '../agentCalculator'
import { useCharCatalogRows } from './useCharCatalogRows'
import { useZzzCalcContext } from './useZzzCalcContext'

const frameTarget = (team: Team) => getTeamFrame0(team).ref

/**
 * Keep the saved identity, but only offer a search tag for a live dimension.
 * Without a saved target, use the Agent's recommended one. It isn't saved, so
 * the team follows later corrections until the player chooses a target.
 */
function useFrameTarget(team: Team) {
  const { database } = useDatabaseContext()
  const key = getMainCharacterKey(team)
  const calc = useZzzCalcContext()
  const saved = useStableTeamSlice(team, frameTarget)
  const members = useStableTeamSlice(team, teamCharacterKeys)
  const chosen = useMemo(
    () => (calc ? moveCombinedAbloomTarget(saved, calc, members) : saved),
    [saved, calc, members]
  )
  // Decide once, so that later settings don't move the target again.
  useLayoutEffect(() => {
    if (chosen !== saved) database.teams.setFrame0(key, { ref: chosen })
  }, [chosen, saved, database, key])
  const { rows, statRows } = useCharCatalogRows(key, calc)
  return useMemo(
    () => ({ ...resolveOptTarget(key, chosen, rows), statRows }),
    [key, chosen, rows, statRows]
  )
}

export const ResolvedOptTargetContext = createContext<ReturnType<
  typeof useFrameTarget
> | null>(null)

/** Resolve once against the equipped calculator, above any build previews. */
export function ResolvedOptTargetProvider({
  team,
  children,
}: {
  team: Team
  children: ReactNode
}) {
  const target = useFrameTarget(team)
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
  const { ref, recommended } = useResolvedOptTarget()
  const key = useCharacterContext()!.key
  const { rows, statRows } = useCharCatalogRows(key, useZzzCalcContext())
  const target = useMemo(
    () => ({
      ...resolveOptTarget(key, recommended ? undefined : ref, rows),
      statRows,
    }),
    [key, ref, recommended, rows, statRows]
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
