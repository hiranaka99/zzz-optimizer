import {
  type FormulaRef,
  getTeamTarget,
  missingTargetHits,
  type TargetHit,
  type Team,
} from '@genshin-optimizer/zzz/db'
import {
  useCharacterContext,
  useDatabaseContext,
  useTeamSlice,
} from '@genshin-optimizer/zzz/db-ui'
import {
  useEquippedHitValues,
  useResolvedOptTarget,
} from '@genshin-optimizer/zzz/formula-ui'
import { useCallback, useMemo } from 'react'

/**
 * How many of several saved hits the page has to leave out: they no longer
 * exist, or have no equivalent in this squad.
 */
function useMissingHits() {
  const { key } = useCharacterContext()!
  const { list, recommended } = useResolvedOptTarget()
  const saved = useTeamSlice(key, savedCount)
  if (!saved || saved.hits + saved.missing <= 1) return 0
  return saved.missing + saved.hits - (recommended ? 0 : list.length)
}
const savedCount = (team: Team) => ({
  hits: getTeamTarget(team).hits.length,
  missing: missingTargetHits(team),
})

type HitsEdit = (hits: readonly TargetHit[]) => readonly TargetHit[] | false

/** What the player calls the target. A single hit has no name. */
export function useTargetName() {
  const { key } = useCharacterContext()!
  const { several } = useResolvedOptTarget()
  const name = useTeamSlice(key, savedName)
  return several ? name : undefined
}
const savedName = (team: Team) => getTeamTarget(team).name

/** Changes a hit of the target. No change if it returns nothing. */
export type ChangeHit = (
  change: (ref: FormulaRef) => FormulaRef | undefined
) => void

/**
 * Edits the hits of the target. The first edit of a recommended target also
 * chooses it, so that later corrections don't replace it.
 * @returns whether the hits were saved
 */
export function useEditHits() {
  const { database } = useDatabaseContext()
  const { key } = useCharacterContext()!
  const { list } = useResolvedOptTarget()
  const missing = useMissingHits()
  return useCallback(
    (edit: HitsEdit) =>
      database.teams.setTargetHits(key, (saved) =>
        edit(saved.length && !missing ? saved : list)
      ),
    [database.teams, key, list, missing]
  )
}

/** Edits the hit in this place of the target's list. */
export function useChangeHit(index: number): ChangeHit {
  const edit = useEditHits()
  return useCallback(
    (change) => {
      edit((hits) => {
        const ref = hits[index] && change(hits[index].ref)
        return (
          !!ref && hits.map((hit, i) => (i === index ? { ...hit, ref } : hit))
        )
      })
    },
    [edit, index]
  )
}

/** The hits that several hits are without: these add nothing to the total. */
export function useHitIssues() {
  const { hits, several } = useResolvedOptTarget()
  const values = useEquippedHitValues()
  const missing = useMissingHits()
  return useMemo(() => {
    const issues = hits.map((_, i) =>
      !several
        ? undefined
        : values[i] === undefined
          ? ('unavailable' as const)
          : values[i] === 0
            ? ('zero' as const)
            : undefined
    )
    const count = issues.filter(Boolean).length + missing
    return { issues, missing, count }
  }, [hits, several, values, missing])
}
