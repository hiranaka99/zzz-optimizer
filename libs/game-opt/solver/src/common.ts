import type {
  Candidate as BaseCnd,
  NumTagFree,
  Range,
} from '@genshin-optimizer/pando/engine'

export const splitThreshold = 2_000_000 // split if there are more possible builds than this
export const minKeep = splitThreshold / 16 // permit smaller donations near the end of a search

export type Candidate = BaseCnd<string | number>
export type BuildResult<ID = Candidate['id']> = { value: number; ids: ID[] }

/** Match exhaustive traversal of the input slots, regardless of dispatch order. */
export function buildOrder<ID>(candidates: { id: ID }[][]) {
  const ranks = candidates.map(
    (slot) => new Map(slot.map(({ id }, index) => [id, index]))
  )
  function compare(a: BuildResult<ID>, b: BuildResult<ID>) {
    if (a.value !== b.value) return b.value - a.value
    for (let i = 0; i < ranks.length; ++i) {
      if (a.ids[i] !== b.ids[i])
        return ranks[i].get(a.ids[i])! - ranks[i].get(b.ids[i])!
    }
    return 0
  }
  // Restore canonical ranks before encoding them in the packed evaluator.
  // Splitting, pruning and group filters can all change the slot order.
  function restore<T extends { id: ID }>(slots: T[][]) {
    return slots.map((slot, i) => {
      const rank = ranks[i]
      for (let j = 1; j < slot.length; ++j)
        if (rank.get(slot[j - 1].id)! > rank.get(slot[j].id)!)
          return [...slot].sort((a, b) => rank.get(a.id)! - rank.get(b.id)!)
      return slot
    })
  }
  return { ranks, compare, restore }
}
/** Eligible IDs in candidate slot order. Groups may share slot lists. */
export type CandidateGroup<ID> = readonly (readonly ID[])[]
export interface Work<ID = Candidate['id']> {
  /** Optional graph shared by groups with the same specialization. */
  nodes?: NumTagFree[]
  /** Shared per-bucket ranges before dominance, for choosing affine columns. */
  originalRanges?: Record<string, Range>[] | undefined
  upperBound?: number | undefined
  ids: CandidateGroup<ID>
  count: number // # of possible builds
}

export interface Progress {
  computed: number // # of builds computed
  failed: number // # of (computed) builds that fail some constraints
  skipped: number // # of builds not computed e.g. via pruning
  remaining: number // # of uncomputed and unskipped builds
  total: number // # of total builds
}

export function buildCount<V>(candidates: readonly (readonly V[])[]): number {
  return candidates.reduce((num, cnds) => num * cnds.length, 1)
}
