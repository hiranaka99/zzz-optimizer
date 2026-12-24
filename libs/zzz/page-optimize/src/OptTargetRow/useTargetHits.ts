import type { FormulaRef, TargetHit } from '@genshin-optimizer/zzz/db'
import { missingTargetHits } from '@genshin-optimizer/zzz/db'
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

type HitsEdit = (hits: readonly TargetHit[]) => readonly TargetHit[] | false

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
  return useCallback(
    (edit: HitsEdit) =>
      database.teams.setTargetHits(key, (saved) =>
        edit(saved.length ? saved : list)
      ),
    [database.teams, key, list]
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
  const { key } = useCharacterContext()!
  const { hits, several } = useResolvedOptTarget()
  const values = useEquippedHitValues()
  const missing = useTeamSlice(key, missingTargetHits) ?? 0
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
