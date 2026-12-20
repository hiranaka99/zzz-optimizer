import type { Candidate, NumTagFree } from '@genshin-optimizer/pando/engine'
import { minKeep, type Work } from './common.js'

/** Graph IDs are local to a search. Omit for the global graph. */
export type QueuedWork = Omit<Work, 'nodes'> & { graphId?: number | undefined }

export function prepareDispatch<ID>(
  original: Candidate<ID>[][],
  remaining: number,
  workerCount: number
) {
  const graphs: NumTagFree[][] = []
  // Each slot's input order doubles as its compact wire ID and tie rank.
  const candidates = original.map((slot) => slot.map((c, id) => ({ ...c, id })))
  const slots = original.map((slot) => ({
    index: new Map(slot.map(({ id }, i) => [id, i])),
    lists: new Map<readonly ID[], number[]>(),
  }))
  const graphIds = new Map<NumTagFree[], number>()
  function makeQueue(works: Work<ID>[], count = remaining) {
    const queue: QueuedWork[] = []
    const share = Math.max(minKeep, count / workerCount)
    for (const work of works) {
      const ids = work.ids.map((ids, i) => {
        const { index, lists } = slots[i]
        let dense = lists.get(ids)
        if (!dense) {
          dense = ids.map((id) => index.get(id)!)
          lists.set(ids, dense)
        }
        return dense
      })
      const item: QueuedWork = {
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
    return queue
  }
  return { candidates, graphs, makeQueue }
}

/** Split a Cartesian product without enumerating builds or copying other slots. */
export function partition(work: QueuedWork, parts: number, out: QueuedWork[]) {
  if (parts <= 1 || work.count <= 1) {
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
  const slot = ids.reduce(
    (best, choices, i) => (choices.length > ids[best].length ? i : best),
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
