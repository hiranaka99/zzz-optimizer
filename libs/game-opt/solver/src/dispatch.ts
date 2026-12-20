import type { Candidate, NumTagFree } from '@genshin-optimizer/pando/engine'
import { minKeep, type Work } from './common.js'

/** Graph IDs are local to a search. Omit for the global graph. */
export type QueuedWork = Omit<Work, 'nodes'> & { graphId?: number | undefined }
/** Split or stolen subsets can still travel inline. */
export type DispatchWork = Omit<QueuedWork, 'ids'> & {
  ids: readonly (number | QueuedWork['ids'][number])[]
}

export function prepareDispatch<ID>(
  original: Candidate<ID>[][],
  remaining: number,
  workerCount: number,
  deferredLists?: readonly (readonly (readonly ID[])[])[]
) {
  const graphs: NumTagFree[][] = []
  // Each slot's input order doubles as its compact wire ID and tie rank.
  const candidates = original.map((slot) => slot.map((c, id) => ({ ...c, id })))
  const slotLists = original.map((): number[][] => [])
  const listIds = new Map<readonly (string | number)[], number>()
  const slots = original.map((slot) => ({
    index: new Map(slot.map(({ id }, i) => [id, i])),
    lists: new Map<readonly ID[], number[]>(),
    byContents: new Map<string, number[]>(),
  }))
  function register(ids: readonly ID[], i: number, beforeInit: boolean) {
    const { index, lists, byContents } = slots[i]
    const known = lists.get(ids)
    if (known) return known
    const dense = ids.map((id) => index.get(id)!)
    const key = dense.join(',')
    const shared = byContents.get(key)
    if (!shared) {
      // Deferred dominance can produce subsets after workers have cloned
      // slotLists. Only those new subsets must travel inline.
      if (beforeInit) listIds.set(dense, slotLists[i].push(dense) - 1)
      byContents.set(key, dense)
    }
    lists.set(ids, shared ?? dense)
    return shared ?? dense
  }
  deferredLists?.forEach((lists, i) => {
    for (const ids of lists) register(ids, i, true)
  })
  const graphIds = new Map<NumTagFree[], number>()
  function makeQueue(works: Work<ID>[], count = remaining) {
    const queue: QueuedWork[] = []
    const share = Math.max(minKeep, count / workerCount)
    for (const work of works) {
      const ids = work.ids.map((list, i) => register(list, i, !deferredLists))
      const item: QueuedWork = {
        different: work.different,
        ids,
        count: work.count,
        upperBound: work.upperBound,
      }
      if (work.originalRanges) item.originalRanges = work.originalRanges
      if (work.nodes) {
        let id = graphIds.get(work.nodes)
        if (id === undefined) {
          id = graphs.push(work.nodes) - 1
          graphIds.set(work.nodes, id)
        }
        item.graphId = id
      }
      partition(
        item,
        Math.min(workerCount, Math.ceil(work.count / share)),
        queue
      )
    }
    return queue.map((work) => ({
      ...work,
      ids: work.ids.map((ids) => listIds.get(ids) ?? ids),
    }))
  }
  return { candidates, graphs, slotLists, makeQueue }
}

/** Split a Cartesian product without enumerating builds or copying other slots. */
export function partition(work: QueuedWork, parts: number, out: QueuedWork[]) {
  if (
    parts <= 1 ||
    work.count <= 1 ||
    (work.different &&
      work.ids.every(
        (list, i) => list.length <= 1 || work.different!.includes(i)
      ))
  ) {
    out.push(work)
    return
  }
  const left = Math.floor(parts / 2)
  const [a, b] = splitProduct(work, left / parts)
  partition(a, left, out)
  partition(b, parts - left, out)
}

/** Cut the widest slot. Round down for donations so the donor keeps its share. */
export function splitProduct(
  work: QueuedWork,
  fraction: number,
  round = Math.round
) {
  const { ids } = work
  // Splitting either guarded slot would change the legal count per
  // choice. Leave those cuts to splitSubwork which has the set IDs.
  const slot = ids.reduce(
    (best, choices, i) =>
      !work.different?.includes(i) && choices.length > ids[best].length
        ? i
        : best,
    0
  )
  const choices = ids[slot]
  const cut = round(choices.length * fraction)
  const perChoice = work.count / choices.length
  return [choices.slice(0, cut), choices.slice(cut)].map((subset) => {
    const child = ids.slice()
    child[slot] = subset
    return { ...work, ids: child, count: perChoice * subset.length }
  })
}
