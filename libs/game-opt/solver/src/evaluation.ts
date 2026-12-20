import {
  type AnyTagFree,
  coversLookup,
  executionStr,
  integerIndex,
  type NumTagFree,
  type Range,
  traverse,
} from '@genshin-optimizer/pando/engine'
import { compileBound } from './branchBounds.js'
import { buildCount, type Candidate } from './common.js'
import { interpret } from './interpret.js'
import { priorities } from './priority.js'

const cacheLimit = 64
const tinyGroupLimit = 50

type Prepared = ReturnType<typeof prepare>
export type Evaluator = (
  input: Prepared['input'],
  threshold: number
) => ReturnType<typeof interpret>

export function evaluate(
  nodes: NumTagFree[],
  minimum: number[],
  candidates: Candidate[][],
  topN: number,
  threshold: number,
  cache: Map<string, Evaluator>,
  ranges?: Record<string, Range>[]
) {
  if (buildCount(candidates) <= tinyGroupLimit)
    return interpret(nodes, minimum, candidates, topN, threshold)

  const prepared = prepare(nodes, minimum, candidates, topN, ranges)
  const { key, input } = prepared
  let run = cache.get(key)
  if (run)
    cache.delete(key) // Reinsert at the most recently used end.
  else {
    run = compileEvaluator(prepared)
    if (cache.size >= cacheLimit) cache.delete(cache.keys().next().value!)
  }
  cache.set(key, run)
  return run(input, threshold)
}

function prepare(
  nodes: NumTagFree[],
  minimum: number[],
  candidates: Candidate[][],
  topN: number,
  ranges?: Record<string, Range>[]
) {
  const columns: Float64Array[] = []
  const minima: number[] = []
  const maxima: number[] = []
  const last = candidates.length - 1
  const { slots: order, choices } = priorities(
    nodes,
    minimum,
    candidates,
    ranges
  )
  // Resolve fixed contributions before entering the variable loops.
  order.sort(
    (a, b) =>
      Number(candidates[b].length === 1) - Number(candidates[a].length === 1)
  )
  const depthOf: number[] = []
  order.forEach((slot, depth) => (depthOf[slot] = depth))
  const suffix: number[] = []
  const ranks: Uint32Array[] = []
  // Each subwork fits in a Uint32. Encode the original rank tuple as a
  // mixed-radix index, independent of both loop and candidate order.
  let stride = 1
  for (let i = last, count = 1; i >= 0; --i) {
    suffix[i] = count
    count *= candidates[order[i]].length
    ranks[i] = Uint32Array.from(choices[i], (rank) => rank * stride)
    stride *= candidates[i].length
  }
  const reads = new Map<
    string,
    {
      depth: number
      slots: number[]
      shape: string
      lower: number
      integer: boolean
    }
  >()
  function pack(key: string) {
    const cached = reads.get(key)
    if (cached) return cached
    // The column layout and sharing matter to the loops, the stat name doesn't.
    let shape = `${reads.size}:`
    let lower = 0
    let integer = true
    let depth = 0
    const slots: number[] = []
    candidates.forEach((slot, i) => {
      let column: Float64Array | undefined
      let min = Number.POSITIVE_INFINITY
      let max = Number.NEGATIVE_INFINITY
      for (let j = 0; j < slot.length; ++j) {
        const value = slot[choices[i][j]][key] ?? 0
        min = Math.min(min, value)
        max = Math.max(max, value)
        if (value === 0) continue
        if (!Number.isInteger(value)) integer = false
        column ??= new Float64Array(slot.length)
        column[j] = value
      }
      shape += !column ? '0' : min === max ? '1' : '2'
      if (!column) return
      lower += min
      const id = columns.length
      columns.push(column)
      minima.push(min)
      maxima.push(max)
      slots[i] = id
      depth = Math.max(depth, depthOf[i])
    })
    if (hasBounds) shape += lower >= 0 ? '+' : '-'
    const read = { depth, slots, shape, lower, integer }
    reads.set(key, read)
    return read
  }

  const checkBounds = order.map(
    (slot, i) => candidates[slot].length > 1 && suffix[i] > 2
  )
  const hasBounds = checkBounds.some(Boolean)
  const filters = nodes.slice(1, minimum.length)
  const roots = [...filters, nodes[0]]
  const ids = new Map<AnyTagFree, number>()
  const id = (node: AnyTagFree) => ids.get(node)!
  const constants: number[] = []
  const tables: (object | string)[] = []
  const bindings = new Map<AnyTagFree, number>()
  const arms = new Map<AnyTagFree, number>()
  const indexed = new Map<AnyTagFree, number>()
  const integral = new Set<AnyTagFree>()
  // A postorder encoding keeps shared edges (including distinct equal
  // constants) and the exact output order. Include all value-dependent
  // decisions made by compileBound, but never embed the actual inputs.
  const shape: unknown[] = [checkBounds, order]
  traverse(roots, (node, visit) => {
    node.x.forEach(visit)
    node.br.forEach(visit)
    ids.set(node, ids.size)
    let detail: unknown
    switch (node.op) {
      case 'read':
        detail = pack(node.tag['q']!).shape
        break
      case 'const':
        if (typeof node.ex === 'number') {
          bindings.set(node, constants.push(node.ex) - 1)
          if (hasBounds)
            detail = Number.isNaN(node.ex) ? 'nan' : node.ex >= 0 ? '+' : '-'
        } else {
          bindings.set(node, tables.push(node.ex) - 1)
          detail = 'string'
        }
        break
      case 'subscript':
        bindings.set(node, tables.push(node.ex) - 1)
        if (hasBounds) {
          if (integerIndex(node.br[0], (n) => pack(n.tag['q']!).integer))
            integral.add(node)
          detail = [
            node.ex.every((v) => typeof v === 'number' && v >= 0),
            integral.has(node),
          ]
        }
        break
      case 'lookup': {
        bindings.set(node, tables.push(node.ex) - 1)
        if (hasBounds) detail = coversLookup(node)
        if (!node.x.every((arg) => arg.op === 'const')) break
        const values = node.x.map((arg) => arg.ex)
        arms.set(node, tables.push(values) - 1)
        const selector = node.br[0]
        if (hasBounds && selector.op === 'subscript') {
          const mapped = selector.ex.map(
            (key) => values[node.ex[key] ?? 0] ?? Number.NaN
          )
          indexed.set(node, tables.push(mapped) - 1)
          detail = mapped.every((v) => typeof v === 'number' && v >= 0)
        }
        break
      }
      case 'thres': {
        const [yes, no] = node.x
        if (hasBounds && yes.op === 'const' && no.op === 'const')
          detail = [yes.ex >= no.ex, yes.ex < no.ex]
        break
      }
      case 'custom':
        detail = node.ex
    }
    shape.push([node.op, node.x.map(id), node.br.map(id), detail])
  })
  shape.push(roots.map(id))
  const key = JSON.stringify(shape)
  const input = {
    candidates,
    ranks,
    columns,
    minima,
    maxima,
    tables,
    suffix,
    topN,
    constants: new Float64Array(constants),
    minimum: new Float64Array(minimum),
  }
  return {
    key,
    input,
    order,
    depthOf,
    nodes,
    roots,
    filters,
    reads,
    bindings,
    arms,
    indexed,
    integral,
    checkBounds,
  }
}

function compileEvaluator({
  input: { candidates, columns, minima, maxima, tables, minimum },
  order,
  depthOf,
  nodes,
  roots,
  filters,
  reads,
  bindings,
  arms,
  indexed,
  integral,
  checkBounds,
}: Prepared): Evaluator {
  const last = candidates.length - 1
  const prefixes = candidates.map(() => '')
  const packed = new Map<string, string>()
  function prefixFor(key: string) {
    const cached = packed.get(key)
    if (cached) return cached
    let sum = '0'
    let depth = 0
    reads.get(key)!.slots.forEach((id, i) => {
      depth = Math.max(depth, depthOf[i])
      const prefix = `const p${id}=${sum}+c${id}[i${i}];`
      if (depth === last && !pending.size) objective += prefix
      else prefixes[depth] += prefix
      sum = `p${id}`
    })
    packed.set(key, sum)
    return sum
  }
  // Visit constraints first so shared subexpressions are available on both
  // paths. Stash each declaration at its last contributing slot.
  const pending = new Set<AnyTagFree>(filters)
  const depths = new Map<AnyTagFree, number>()
  const declarations = candidates.map(() => '')
  // Only dependencies reachable without crossing a branch are unconditional.
  // Inline single-use guarded expressions. Memoize shared ones at their
  // last contributing slot so a DAG cannot expand into exponential code.
  const required = new Set<AnyTagFree>()
  function requireUnconditional(outputs: NumTagFree[]) {
    traverse(outputs, (node, visit) => {
      required.add(node)
      node.br.forEach(visit)
      if (node.op !== 'thres' && node.op !== 'match' && node.op !== 'lookup')
        node.x.forEach(visit)
    })
  }
  // An objective may reuse a guarded filter arm. Keep it lazy until the
  // filter has passed, even if the objective always needs it.
  requireUnconditional(filters.length ? filters : roots)
  const shared = new Set<AnyTagFree>()
  const used = new Set<AnyTagFree>()
  function use(node: AnyTagFree) {
    if (used.has(node)) shared.add(node)
    else used.add(node)
  }
  roots.forEach(use)
  traverse(roots, (node, visit) => {
    node.x.forEach(use)
    node.br.forEach(use)
    if (node.op === 'sumfrac') use(node.x[0])
    node.x.forEach(visit)
    node.br.forEach(visit)
  })
  let preamble = ''
  let objective = ''
  const { str, names } = executionStr(
    roots,
    'x',
    ({ tag }) => prefixFor(tag['q']!),
    (node, declaration) => {
      let depth = node.op === 'read' ? reads.get(node.tag['q']!)!.depth : 0
      for (const arg of node.x) depth = Math.max(depth, depths.get(arg)!)
      for (const arg of node.br) depth = Math.max(depth, depths.get(arg)!)
      if (node.op === 'custom' && filters.length) depth = last
      depths.set(node, depth)
      if (!declaration) return
      if (node.op === 'const') preamble += `const ${declaration};`
      else if (!pending.size && depth === last)
        objective += `const ${declaration};`
      else declarations[depth] += `const ${declaration};`
      if (pending.delete(node) && !pending.size)
        requireUnconditional([nodes[0]])
    },
    (values, node) =>
      `t${values === node.ex ? bindings.get(node) : arms.get(node)}`,
    (node) =>
      typeof node.ex === 'number'
        ? `constants[${bindings.get(node)}]`
        : `t${bindings.get(node)}`,
    (node) =>
      required.has(node) || node.op === 'const' || node.op === 'read'
        ? undefined
        : shared.has(node)
          ? 'shared'
          : 'inline'
  )
  // Once a filter is exact, check it just once at that depth.
  const constraints = filters.flatMap((n, i) =>
    depths.get(n) === last ? [`minimum[${i + 1}]>${names.get(n)}`] : []
  )
  const bounds = nodes.slice(0, minimum.length).map((node, i) =>
    node.op === 'read' ||
    !checkBounds.some((check, depth) => check && depth < depths.get(node)!)
      ? undefined
      : compileBound(node, `bound${i}`, {
          constant: (node) => names.get(node)!,
          table: (node) =>
            `t${node.op === 'lookup' ? indexed.get(node) : bindings.get(node)}`,
          lookup: (node) => tables[indexed.get(node)!] as number[],
          minimum: (key) => reads.get(key)!.lower,
          integer: (node) => integral.has(node),
        })
  )
  function extreme(key: string, depth: number, extrema: 'minima' | 'maxima') {
    let value = '0'
    let resolved = true
    // Preserve the scoring loop's left-to-right additions, even at a cutoff
    // separated from a real build by only one floating-point step.
    reads.get(key)!.slots.forEach((column, i) => {
      if (depthOf[i] > depth) {
        resolved = false
        value += `+${extrema}[${column}]`
      } else if (resolved) value = `p${column}`
      else value += `+c${column}[i${i}]`
    })
    return value
  }
  function upperBound(j: number, depth: number) {
    const node = nodes[j]
    const resolved = depths.get(node)!
    if (depth === resolved && (j !== 0 || checkBounds[depth]))
      return names.get(node)
    if (depth >= resolved || !checkBounds[depth]) return
    function varies(key: string) {
      const id = reads.get(key)!.slots[order[depth]]
      return id !== undefined && minima[id] !== maxima[id]
    }
    if (node.op === 'read') {
      const key = node.tag['q']!
      return varies(key) ? extreme(key, depth, 'maxima') : undefined
    }
    const bound = bounds[j]
    if (!bound?.keys.some(varies)) return
    const args = bound.keys.map(
      (key, i) =>
        `${bound.lower.has(i) ? extreme(key, depth, 'minima') : 0},${extreme(key, depth, 'maxima')}`
    )
    return `bound${j}(${args})`
  }
  const loops = prefixes.map((prefix, i) => {
    const slot = order[i]
    let body = `for(let i${slot}=0;i${slot}<candidates[${slot}].length;++i${slot}){${prefix}${declarations[i]}`
    if (i === last) return body
    const checks: string[] = []
    filters.forEach((_, j) => {
      const upper = upperBound(j + 1, i)
      if (upper) checks.push(`minimum[${j + 1}]>${upper}`)
    })
    const upper = upperBound(0, i)
    if (upper) checks.push(`m>-Infinity && m>${upper}`)
    if (checks.length)
      body += `if(${checks.join('||')}){skipped+=suffix[${i}];continue;}`
    return body
  })
  // A subwork has at most splitThreshold combinations. Keep one flat index
  // per winner and recover the original (possibly string) IDs only at the end.
  const body = `'use strict';
const {candidates,ranks,columns,minima,maxima,tables,suffix,constants,minimum,topN}=input
const [${tables.map((_, i) => `t${i}`)}]=tables
${preamble}
${bounds.map((b) => b?.code).join('\n')}
const ${str}
const [${columns.map((_, i) => `c${i}`)}]=columns
const scores=new Float64Array(topN),indices=new Uint32Array(topN)
let failed=0,skipped=0,size=0
${loops.join('')}
  if(${constraints.join('||') || 'false'}){failed+=1;continue}
  ${objective}
  const value=${names.get(nodes[0])}
  if(value<m)continue
  const index=${candidates.map((_, i) => `ranks[${i}][i${i}]`).join('+')}
  if(size===topN && value===m && index>=indices[topN-1])continue
  let i=Math.min(size,topN-1)
  while(i>0 && (scores[i-1]<value || (scores[i-1]===value && indices[i-1]>index))){
    scores[i]=scores[i-1]
    indices[i]=indices[i-1]
    --i
  }
  scores[i]=value
  indices[i]=index
  if(size<topN)++size
  if(size===topN)m=scores[size-1]
${'}'.repeat(candidates.length)}
return{failed,skipped,results:Array.from({length:size},(_,i)=>{
  let index=indices[i]
  const ids=[]
  for(let s=candidates.length-1;s>=0;--s){
    const slot=candidates[s]
    ids[s]=slot[index%slot.length].id
    index=Math.floor(index/slot.length)
  }
  return{value:scores[i],ids}
})}`
  return new Function('input', 'm', body) as Evaluator
}
