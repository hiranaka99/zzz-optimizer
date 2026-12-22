import {
  getMainCharacterKey,
  getTeamFrame0,
  type Team,
  teamCharacterKeys,
} from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useStableTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import {
  lookupFormulaRef,
  moveCombinedAbloomTarget,
  sameFormula,
} from '@genshin-optimizer/zzz/formula'
import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useMemo,
} from 'react'
import { dimReadForDisplay } from '../catalogListing'
import { useCharCatalogRows } from './useCharCatalogRows'
import { useZzzCalcContext } from './useZzzCalcContext'

const frameTarget = (team: Team) => getTeamFrame0(team).ref

/** Keep the saved identity, but only offer a search tag for a live dimension. */
function useFrameTarget(team: Team) {
  const { database } = useDatabaseContext()
  const key = getMainCharacterKey(team)
  const calc = useZzzCalcContext()
  const saved = useStableTeamSlice(team, frameTarget)
  const members = useStableTeamSlice(team, teamCharacterKeys)
  const raw = useMemo(
    () => (calc ? moveCombinedAbloomTarget(saved, calc, members) : saved),
    [saved, calc, members]
  )
  // Decide once, so that later settings don't move the target again.
  useLayoutEffect(() => {
    if (raw !== saved) database.teams.setFrame0(key, { ref: raw })
  }, [raw, saved, database, key])
  const { rows, statRows } = useCharCatalogRows(key, calc)
  return useMemo(() => {
    const looked = lookupFormulaRef(raw)
    const row =
      looked && rows.find(({ entry }) => sameFormula(entry, looked.ref))
    const live = row && dimReadForDisplay(row, looked.ref.dim, looked.ref)
    return {
      statRows,
      ref: looked?.ref,
      tag: live?.tag,
      entry: looked?.entry,
      calcRead: live?.read,
      dims: row ? [...row.reads.keys()] : [],
      reads: row?.reads,
    }
  }, [raw, rows, statRows])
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

export function useResolvedOptTarget() {
  const target = useContext(ResolvedOptTargetContext)
  if (!target) throw new Error('Missing ResolvedOptTargetProvider')
  return target
}
