import type {
  Candidate as BaseCnd,
  NumTagFree,
} from '@genshin-optimizer/pando/engine'

export const splitThreshold = 2_000_000 // split if there are more possible builds than this
export const minKeep = splitThreshold / 16 // permit smaller donations near the end of a search

export type Candidate = BaseCnd<string | number>
export type BuildResult<ID = Candidate['id']> = { value: number; ids: ID[] }
/** Eligible IDs in candidate slot order. Groups may share slot lists. */
export type CandidateGroup<ID> = readonly (readonly ID[])[]
export interface Work {
  /** Shared within a dispatch batch. Stolen work can use the global graph. */
  nodes?: NumTagFree[]
  upperBound?: number
  ids: CandidateGroup<Candidate['id']>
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
