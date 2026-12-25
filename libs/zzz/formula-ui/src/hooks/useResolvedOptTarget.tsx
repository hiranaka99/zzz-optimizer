import type { Preset } from '@genshin-optimizer/game-opt/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import {
  getMainCharacterKey,
  getTeamTarget,
  isEnemyStunned,
  missingTargetHits,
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
import {
  moveTargetHits,
  presetRows,
  resolveOptTarget,
} from '../agentCalculator'
import type { CatalogJoinedRow } from '../catalogListing'
import { useCharCatalogRows } from './useCharCatalogRows'
import { useSetupOwner, useSetupOwnerCalc } from './useSetupOwner'
import { useZzzCalcContext } from './useZzzCalcContext'

const savedHits = (team: Team) => getTeamTarget(team).hits
const enemyIsStunned = (team: Team) =>
  isEnemyStunned(
    getTeamTarget(team).settings.conditionals,
    getMainCharacterKey(team)
  )

/** The page already shares the rows of the shared settings. */
function useHitRows(
  key: CharacterKey,
  calc: ReturnType<typeof useZzzCalcContext>,
  shared: CatalogJoinedRow[]
) {
  return useMemo(() => {
    const others = calc && presetRows(key, calc)
    return (preset: Preset) =>
      preset === 'preset0' || !others ? shared : others(preset)
  }, [key, calc, shared])
}

/**
 * What the build around it lists for the target, and for the stats of the Agent
 * whose gear changes.
 */
function useTargetRows(key: CharacterKey) {
  const pageCalc = useZzzCalcContext()
  const calc = useSetupOwnerCalc(pageCalc)
  const geared = useCharacterContext()?.key ?? key
  const { rows } = useCharCatalogRows(key, calc)
  const { statRows } = useCharCatalogRows(geared, pageCalc)
  return { calc, statRows, hitRows: useHitRows(key, calc, rows) }
}

/**
 * Keep the saved hits, but only offer a search tag for a live dimension.
 * Without a saved target, use the Agent's recommended one. It isn't saved, so
 * the team follows later corrections until the player chooses a target.
 */
function useTeamOptTarget(team: Team) {
  const { database } = useDatabaseContext()
  const key = getMainCharacterKey(team)
  const { calc, statRows, hitRows } = useTargetRows(key)
  const saved = useStableTeamSlice(team, savedHits)
  const members = useStableTeamSlice(team, teamCharacterKeys)
  const chosen = useMemo(
    () => (calc ? moveTargetHits(saved, calc, members) : saved),
    [saved, calc, members]
  )
  const missing = missingTargetHits(team)
  // Decide once, so that later settings don't move the target again. But saving
  // the list drops the hits that it is without, which needs the player's consent.
  useLayoutEffect(() => {
    if (chosen === saved || missing) return
    if (saved.length > 1 && chosen.length < saved.length) return
    database.teams.setTargetHits(key, chosen)
  }, [chosen, saved, missing, database, key])
  const stunned = enemyIsStunned(team)
  return useMemo(
    () => ({ ...resolveOptTarget(key, chosen, stunned, hitRows), statRows }),
    [key, chosen, stunned, hitRows, statRows]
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
  const { list, recommended, enemyStunned } = useResolvedOptTarget()
  const key = useSetupOwner()!
  const { statRows, hitRows } = useTargetRows(key)
  const target = useMemo(
    () => ({
      ...resolveOptTarget(key, recommended ? [] : list, enemyStunned, hitRows),
      statRows,
    }),
    [key, list, recommended, enemyStunned, hitRows, statRows]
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
