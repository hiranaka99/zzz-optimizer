import { type AnyTagFree, type BaseRead, traverse } from '../node'
import { assertUnreachable, customOps, type Range } from '../util'
import { type SetBudget, setSum } from './setBudget'

type SlotRanges = Record<string, Range>[]
type TableScan = Range & { start: number; last: number }
export type TableScans = Map<readonly (number | string)[], TableScan>
type ReadInput = {
  index: number
  key: string
  min: number
  max: number
  suffix: Range[]
}
type Step = {
  budget?: ReturnType<typeof setSum>
  index: number
  node: AnyTagFree
  args: number[]
  branch: number
  threshold: number
  scan: TableScan | undefined
  integerIndex?: boolean
  validIndex?: boolean
  completeTable?: Step
}

/** Endpoint tests alone cannot exclude fractional indices inside a range. */
export function integerIndex(
  node: AnyTagFree,
  read: (node: BaseRead) => boolean
): boolean {
  switch (node.op) {
    case 'const':
      return Number.isInteger(node.ex)
    case 'read':
      return read(node)
    case 'sum':
    case 'prod':
    case 'min':
    case 'max':
    case 'thres':
    case 'match':
    case 'lookup':
      return node.x.every((arg) => integerIndex(arg, read))
    default:
      return false
  }
}

/** Only omit a lookup's default when the selector cannot miss. */
export function coversLookup(node: AnyTagFree) {
  if (node.op !== 'lookup') return false
  const keys = node.ex
  function covered(key: AnyTagFree): boolean {
    if (key.op === 'const') return Object.hasOwn(keys, key.ex)
    return (key.op === 'thres' || key.op === 'match') && key.x.every(covered)
  }
  return covered(node.br[0])
}

/** One topological order and pair of scratch buffers per range pass. */
export class RangePlan {
  readonly indices = new Map<AnyTagFree, number>()
  readonly mins: Float64Array
  readonly maxs: Float64Array
  private readonly reads: ReadInput[] = []
  private readonly steps: Step[] = []
  private readonly subscripts = new Map<number, Step>()
  private readonly varying: Uint8Array
  private readonly varyingReads: ReadInput[] = []
  private readonly varyingSteps: Step[] = []

  constructor(
    nodes: AnyTagFree[],
    private readonly cat: string,
    tables: TableScans = new Map(),
    budget?: SetBudget
  ) {
    const { indices } = this
    traverse(nodes, (node, visit) => {
      node.x.forEach(visit)
      node.br.forEach(visit)
      const index = indices.size
      indices.set(node, index)
      if (node.op === 'read') {
        this.reads.push({
          index,
          key: node.tag[cat]!,
          min: 0,
          max: 0,
          suffix: [],
        })
      } else if (node.op !== 'const') {
        let scan: TableScan | undefined
        if (node.op === 'subscript') {
          scan = tables.get(node.ex)
          if (!scan) {
            scan = { start: -1, last: -1, min: 0, max: 0 }
            tables.set(node.ex, scan)
          }
        }
        const branch = indices.get(node.br[0])!
        const step: Step = {
          budget: setSum(node, cat, budget),
          index,
          node,
          args: (node.op === 'lookup' && coversLookup(node)
            ? node.x.slice(1)
            : node.x
          ).map((x) => indices.get(x)!),
          branch,
          threshold: indices.get(node.br[1])!,
          scan,
        }
        if (scan) this.subscripts.set(index, step)
        if (
          node.op === 'lookup' &&
          node.br[0].op === 'subscript' &&
          node.br[0].ex.every((key) => Object.hasOwn(node.ex, key))
        )
          step.completeTable = this.subscripts.get(branch)!
        this.steps.push(step)
      }
    })
    this.mins = new Float64Array(indices.size)
    this.maxs = new Float64Array(indices.size)
    this.varying = new Uint8Array(indices.size)
    for (const [node, i] of indices) {
      if (node.op === 'const')
        this.mins[i] = this.maxs[i] =
          typeof node.ex === 'number' ? node.ex : Number.NaN
    }
  }

  /** Compute whole-group bounds, or prepare one slot for repeated candidate
   * evaluations. Keep addition order for fractional ties. */
  prepare(slots: SlotRanges, slot = slots.length) {
    const { mins, maxs, varying, varyingReads, varyingSteps } = this
    varyingReads.length = varyingSteps.length = 0
    for (const step of this.subscripts.values()) {
      step.integerIndex = integerIndex(step.node.br[0], (read) => {
        const key = read.tag[this.cat]!
        for (const slot of slots) {
          const r = slot[key]
          if (r && !r.integer && !(r.min === r.max && Number.isInteger(r.min)))
            return false
        }
        return true
      })
    }
    for (const input of this.reads) {
      const { key, suffix, index } = input
      const local = slots[slot]?.[key]
      const changes = local !== undefined && local.min !== local.max
      input.min = input.max = suffix.length = 0
      for (let i = 0; i < slots.length; i++) {
        if (i === slot && changes) continue
        const range = slots[i][key]
        if (!range) continue
        if (i > slot && changes) suffix.push(range)
        else {
          input.min += range.min
          input.max += range.max
        }
      }
      varying[index] = changes ? 1 : 0
      if (changes) varyingReads.push(input)
      else {
        mins[index] = input.min
        maxs[index] = input.max
      }
    }

    // Whole-group bounds have no varying slot. For candidate pruning, only
    // propagate dependencies that affect the range.
    if (!varyingReads.length) {
      this.run(this.steps)
      return
    }
    for (const step of this.steps) {
      const { index, node, args, branch } = step
      let changes =
        node.op === 'subscript' || step.completeTable ? varying[branch] : 0
      if (node.op === 'thres')
        changes |= varying[branch] | varying[step.threshold]
      for (const x of args) changes |= varying[x]
      varying[index] = changes
      if (changes) varyingSteps.push(step)
      else this.evaluateStep(step)
    }
  }

  evaluate(candidate: Record<string, number>) {
    const { mins, maxs } = this
    for (const { index, key, min, max, suffix } of this.varyingReads) {
      const value = candidate[key] ?? 0
      let lo = min + value,
        hi = max + value
      for (const range of suffix) {
        lo += range.min
        hi += range.max
      }
      mins[index] = lo
      maxs[index] = hi
    }

    this.run(this.varyingSteps)
  }

  private run(steps: Step[]) {
    for (const step of steps) this.evaluateStep(step)
  }

  private evaluateStep(step: Step) {
    const { mins, maxs } = this
    const { index, node, args, branch } = step
    let lo: number, hi: number
    switch (node.op) {
      case 'sum':
        lo = hi = 0
        for (const x of args) {
          lo += mins[x]
          hi += maxs[x]
        }
        if (step.budget)
          hi = Math.min(
            hi,
            step.budget(
              args.map((x) => maxs[x]),
              0,
              (a, b) => a + b,
              Math.max
            )
          )
        break
      case 'prod':
        lo = hi = 1
        for (const x of args) {
          const a = lo * mins[x],
            b = lo * maxs[x]
          const c = hi * mins[x],
            d = hi * maxs[x]
          lo = Math.min(a, b, c, d)
          hi = Math.max(a, b, c, d)
        }
        break
      case 'min':
        lo = hi = Number.POSITIVE_INFINITY
        for (const x of args) {
          lo = Math.min(lo, mins[x])
          hi = Math.min(hi, maxs[x])
        }
        break
      case 'max':
        lo = hi = Number.NEGATIVE_INFINITY
        for (const x of args) {
          lo = Math.max(lo, mins[x])
          hi = Math.max(hi, maxs[x])
        }
        break
      case 'thres': {
        const [yes, no] = args
        const { threshold } = step
        if (mins[branch] >= maxs[threshold]) {
          lo = mins[yes]
          hi = maxs[yes]
        } else if (maxs[branch] < mins[threshold]) {
          lo = mins[no]
          hi = maxs[no]
        } else {
          lo = Math.min(mins[yes], mins[no])
          hi = Math.max(maxs[yes], maxs[no])
        }
        break
      }
      case 'match':
      case 'lookup': {
        lo = Number.POSITIVE_INFINITY
        hi = Number.NEGATIVE_INFINITY
        const first = step.completeTable?.validIndex ? 1 : 0
        for (let i = first; i < args.length; i++) {
          lo = Math.min(lo, mins[args[i]])
          hi = Math.max(hi, maxs[args[i]])
        }
        break
      }
      case 'sumfrac': {
        const x = mins[args[0]],
          y = maxs[args[0]]
        const c = mins[args[1]],
          d = maxs[args[1]]
        if (x + c > 0 || y + d < 0) {
          const a = x / (x + c),
            b = x / (x + d)
          const e = y / (y + c),
            f = y / (y + d)
          lo = Math.min(a, b, e, f)
          hi = Math.max(a, b, e, f)
        } else lo = hi = Number.NaN
        break
      }
      case 'subscript': {
        // Clipping an invalid index could reuse a valid scan and fold a
        // comparison to the wrong arm (undefined >= threshold is false).
        const start = mins[branch]
        const last = maxs[branch]
        step.validIndex =
          start >= 0 &&
          last < node.ex.length &&
          (step.integerIndex || (start === last && Number.isInteger(start)))
        if (!step.validIndex || typeof node.ex[0] !== 'number') {
          lo = hi = Number.NaN
          break
        }
        // Share the last scan of each table across groups in this search.
        const scan = step.scan!
        if (scan.start === start && scan.last === last) {
          lo = scan.min
          hi = scan.max
          break
        }
        lo = Number.POSITIVE_INFINITY
        hi = Number.NEGATIVE_INFINITY
        for (let i = start; i <= last; i++) {
          const value = node.ex[i] as number
          lo = Math.min(lo, value)
          hi = Math.max(hi, value)
        }
        scan.start = start
        scan.last = last
        scan.min = lo
        scan.max = hi
        break
      }
      case 'custom': {
        const range = customOps[node.ex].range(
          args.map((x) => ({ min: mins[x], max: maxs[x] }))
        )
        lo = range.min
        hi = range.max
        break
      }
      case 'read':
      case 'const':
        return // initialized separately
      default:
        assertUnreachable(node)
    }
    mins[index] = lo
    maxs[index] = hi
  }
}

export function computeNodeRanges(
  nodes: AnyTagFree[],
  cat: string,
  slots: SlotRanges,
  tables?: TableScans
) {
  const plan = new RangePlan(nodes, cat, tables)
  plan.prepare(slots)
  const result = new Map<AnyTagFree, Range>()
  for (const [node, i] of plan.indices)
    result.set(node, { min: plan.mins[i], max: plan.maxs[i] })
  return result
}
