import type { NumTagFree } from '@genshin-optimizer/pando/engine'
import { executionStr } from '@genshin-optimizer/pando/engine'
import type { BuildResult, Candidate, Progress, Work } from './common.js'
import { minKeep } from './common.js'
import { splitSubwork } from './split.js'

const cleanThreshold = 3000 // clean results if there are more results than this

export interface WorkerConfig {
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate[][]
  topN: number
}

export type Subwork = {
  upperBound?: number
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Candidate[][]
  count: number
}

export class Worker {
  nodes: NumTagFree[]
  minimum: number[]
  candidates: Map<Candidate['id'], Candidate>[]
  topN: number

  subworks: Subwork[] = []
  builds: BuildResult[] = []
  private readonly evaluators = new Map<string, Evaluator>()

  progress: Progress = {
    computed: 0,
    failed: 0,
    skipped: 0,
    remaining: 0,
    total: 0,
  }

  constructor(cfg: WorkerConfig) {
    this.nodes = cfg.nodes
    this.minimum = cfg.minimum
    this.candidates = cfg.candidates.map(
      (cnds) => new Map(cnds.map((c) => [c.id, c]))
    )
    this.topN = cfg.topN
  }

  add(works: Work[]): void {
    const { subworks, progress, candidates } = this
    // The coordinator dispatches best-first, but compute pops from the end.
    const batch: Subwork[] = []
    for (let i = works.length - 1; i >= 0; i--) {
      const {
        ids,
        count,
        nodes = this.nodes,
        upperBound = Number.POSITIVE_INFINITY,
      } = works[i]
      if (upperBound < this.minimum[0]) {
        progress.skipped += count
        continue
      }
      progress.remaining += count
      batch.push({
        nodes,
        upperBound,
        minimum: this.minimum,
        candidates: ids.map((ids, slot) =>
          ids.map((id) => candidates[slot].get(id)!)
        ),
        count,
      })
    }
    subworks.unshift(...batch)
  }

  steal(maxKeep: number): Work[] {
    const { subworks, progress } = this
    let quota = progress.remaining - Math.max(Math.floor(maxKeep), minKeep)
    if (quota <= 0) return []
    let whole = 0
    while (subworks[whole].count <= quota) quota -= subworks[whole++].count
    const stealing = subworks.splice(0, whole)

    // Divide the next Cartesian product along its widest slot. This works
    // even for a single group below the normal evaluation split threshold.
    if (quota > 0) {
      const next = subworks[0]
      const slot = next.candidates.reduce(
        (best, c, i, slots) => (c.length > slots[best].length ? i : best),
        0
      )
      const choices = next.candidates[slot]
      const perChoice = next.count / choices.length
      const take = Math.floor(quota / perChoice)
      if (take) {
        const candidates = [...next.candidates]
        candidates[slot] = choices.slice(0, take)
        const count = take * perChoice
        stealing.push({ ...next, candidates, count })
        next.candidates[slot] = choices.slice(take)
        next.count -= count
      }
    }
    for (const work of stealing) progress.remaining -= work.count
    return stealing.map(({ candidates, count, upperBound }) => ({
      ids: candidates.map((cnds) => cnds.map((c) => c.id)),
      count,
      upperBound: upperBound ?? Number.POSITIVE_INFINITY,
    }))
  }

  hasWork(): boolean {
    return !!this.subworks.length
  }

  compute(): void {
    const next = this.subworks.pop()
    if (!next) return
    // The local or broadcast cutoff may have advanced since dispatch.
    if (next.upperBound !== undefined && next.upperBound < this.minimum[0]) {
      this.progress.skipped += next.count
      this.progress.remaining -= next.count
      return
    }
    next.minimum[0] = this.minimum[0]
    const subwork = splitSubwork(next, this)
    if (Array.isArray(subwork)) {
      this.subworks.push(...subwork)
      return
    }

    const { progress, topN } = this
    const { nodes, minimum, candidates, count } = subwork
    const f = compile(
      nodes,
      minimum,
      topN,
      'q',
      candidates.length,
      this.evaluators
    )
    const { failed, results } = f(candidates, this.minimum[0])
    progress.computed += count
    progress.failed += failed
    progress.remaining -= count
    this.builds.push(...results)
    this.builds.sort((a, b) => b.value - a.value).splice(topN)
    if (this.builds.length === topN)
      this.minimum[0] = Math.max(this.minimum[0], this.builds[topN - 1].value)
  }

  setOptThreshold(threshold: number): void {
    if (!(threshold > this.minimum[0])) return
    this.minimum[0] = threshold
    this.builds = this.builds.filter((b) => b.value >= threshold)
  }

  resetProgress(): { builds: BuildResult[] } & Progress {
    const { progress, builds } = this
    const out = { builds: [...builds], ...progress }
    progress.computed = 0
    progress.failed = 0
    progress.skipped = 0
    return out
  }
}

type Evaluator = (
  candidates: Candidate[][],
  m0: number
) => { failed: number; results: BuildResult[] }

function compile(
  nodes: NumTagFree[],
  minimum: number[],
  topN: number,
  dynTagCat: string,
  slotCount: number,
  cache: Map<string, Evaluator>
): Evaluator {
  const slotIds = [...new Array(slotCount)].map((_, i) => i)
  const cnds = slotIds.map((i) => `cnds${i}`) // cnds0, cnds1, ..
  const cs = slotIds.map((i) => `c${i}`) // c0, c1, ..

  const { str, names } = executionStr(nodes, 'x', ({ tag }) => {
    const vals = cs.map((c) => `(${c}['${tag[dynTagCat]}']??0)`)
    return `+(${vals.join('+')}+0)`
  })
  const nodeNames = nodes.map((n) => names.get(n)!)
  const constraints = minimum.map((m, i) => !!i && `${m}>${nodeNames[i]}`) // exclude opt threshold
  const ids = cs.map((c) => `${c}['id']`)

  const lenCheck = `if(${cleanThreshold}<out.length){
  out.sort((a,b)=>b.value-a.value).splice(${topN})
  m=out[${topN - 1}].value
}`
  const forEachO = slotIds.map((i) => `for(const ${cs[i]} of ${cnds[i]}){`)
  const forEachC = slotIds.map((i) => (i === 1 ? `}${lenCheck}` : '}'))
  const body = `'use strict';
const[${cnds}]=candidates,out=[];let failed=0
${forEachO.join('')}
  const ${str}
  if(${constraints.join('||')}){failed+=1;continue}
  if(m>${names.get(nodes[0])})continue
  out.push({ids:[${ids}],value:${names.get(nodes[0])}})
${forEachC.join('')}
return{failed,results:out}`
  let evaluate = cache.get(body)
  if (!evaluate) {
    evaluate = new Function('candidates', 'm', body) as Evaluator
    cache.set(body, evaluate)
  }
  return evaluate
}
