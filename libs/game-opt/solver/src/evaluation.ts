import {
  type AnyTagFree,
  executionStr,
  type NumTagFree,
} from '@genshin-optimizer/pando/engine'
import { compileBound } from './branchBounds.js'
import type { BuildResult, Candidate } from './common.js'

type Input = {
  candidates: Candidate[][]
  columns: Float64Array[]
  minima: number[]
  maxima: number[]
}
export type Evaluator = (
  input: Input,
  threshold: number
) => {
  failed: number
  skipped: number
  results: BuildResult[]
}

export function evaluate(
  nodes: NumTagFree[],
  minimum: number[],
  candidates: Candidate[][],
  topN: number,
  threshold: number,
  cache: Map<string, Evaluator>
) {
  const columns: Float64Array[] = []
  const minima: number[] = []
  const maxima: number[] = []
  const prefixes = candidates.map(() => '')
  const reads = new Map<
    string,
    { sum: string; depth: number; slots: number[] }
  >()
  function pack(key: string) {
    const cached = reads.get(key)
    if (cached) return cached.sum
    let sum = '0'
    let depth = 0
    const slots: number[] = []
    candidates.forEach((slot, i) => {
      let column: Float64Array | undefined
      let min = Number.POSITIVE_INFINITY
      let max = Number.NEGATIVE_INFINITY
      for (let j = 0; j < slot.length; ++j) {
        const value = slot[j][key] ?? 0
        min = Math.min(min, value)
        max = Math.max(max, value)
        if (value === 0) continue
        column ??= new Float64Array(slot.length)
        column[j] = value
      }
      if (!column) return
      const id = columns.length
      columns.push(column)
      minima.push(min)
      maxima.push(max)
      slots[i] = id
      prefixes[i] += `const p${id}=${sum}+c${id}[i${i}];`
      sum = `p${id}`
      depth = i
    })
    reads.set(key, { sum, depth, slots })
    return sum
  }

  // Visit constraints first so shared subexpressions are available on both
  // paths. Stash each declaration at its last contributing slot.
  const filters = nodes.slice(1, minimum.length)
  const pending = new Set<AnyTagFree>(filters)
  const depths = new Map<AnyTagFree, number>()
  const declarations = candidates.map(() => '')
  let objective = ''
  const { str, names } = executionStr(
    [...filters, nodes[0]],
    'x',
    ({ tag }) => pack(tag['q']!),
    (node, declaration) => {
      let depth = node.op === 'read' ? reads.get(node.tag['q']!)!.depth : 0
      for (const arg of node.x) depth = Math.max(depth, depths.get(arg)!)
      for (const arg of node.br) depth = Math.max(depth, depths.get(arg)!)
      if (node.op === 'custom' && filters.length) depth = candidates.length - 1
      depths.set(node, depth)
      if (!pending.size && depth === candidates.length - 1)
        objective += `const ${declaration};`
      else declarations[depth] += `const ${declaration};`
      pending.delete(node)
    }
  )
  const constraints = filters.map((n, i) => `${minimum[i + 1]}>${names.get(n)}`)
  const bounds = nodes
    .slice(0, minimum.length)
    .map((node, i) => compileBound(node, `bound${i}`))
  function extreme(key: string, depth: number, extrema: 'minima' | 'maxima') {
    let value = '0'
    // Preserve the scoring loop's left-to-right additions, even at a cutoff
    // separated from a real build by only one floating-point step.
    reads.get(key)!.slots.forEach((column, i) => {
      if (i <= depth) value = `p${column}`
      else value += `+${extrema}[${column}]`
    })
    return value
  }
  function upperBound(j: number, depth: number) {
    const node = nodes[j]
    if (depths.get(node)! <= depth) return names.get(node)
    if (node.op === 'read') return extreme(node.tag['q']!, depth, 'maxima')
    const bound = bounds[j]
    if (!bound) return
    const args = bound.keys.map(
      (key) =>
        `${extreme(key, depth, 'minima')},${extreme(key, depth, 'maxima')}`
    )
    return `bound${j}(${args})`
  }
  const loops = prefixes.map((prefix, i) => {
    let body = `for(let i${i}=0;i${i}<candidates[${i}].length;++i${i}){${prefix}${declarations[i]}`
    if (i === candidates.length - 1) return body
    const checks: string[] = []
    filters.forEach((_, j) => {
      const upper = upperBound(j + 1, i)
      if (upper) checks.push(`${minimum[j + 1]}>${upper}`)
    })
    const upper = upperBound(0, i)
    if (upper) checks.push(`m>-Infinity && m>${upper}`)
    if (checks.length)
      body += `if(${checks.join('||')}){index+=suffix[${i}];skipped+=suffix[${i}];continue;}`
    return body
  })
  // A subwork has at most splitThreshold combinations. Keep one flat index
  // per winner and recover the original (possibly string) IDs only at the end.
  const body = `'use strict';
const {candidates,columns,minima,maxima}=input
${bounds.map((b) => b?.code).join('\n')}
const suffix=[]
for(let s=candidates.length-1,count=1;s>=0;--s){
  suffix[s]=count
  count*=candidates[s].length
}
const ${str}
const [${columns.map((_, i) => `c${i}`)}]=columns
const scores=new Float64Array(${topN}),indices=new Uint32Array(${topN})
let failed=0,skipped=0,size=0,index=-1
${loops.join('')}
  ++index
  if(${constraints.join('||') || 'false'}){failed+=1;continue}
  ${objective}
  const value=${names.get(nodes[0])}
  if(value<m || (size===${topN} && value===m))continue
  let i=Math.min(size,${topN - 1})
  while(i>0 && scores[i-1]<value){
    scores[i]=scores[i-1]
    indices[i]=indices[i-1]
    --i
  }
  scores[i]=value
  indices[i]=index
  if(size<${topN})++size
  if(size===${topN})m=scores[size-1]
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
  let run = cache.get(body)
  if (!run) {
    run = new Function('input', 'm', body) as Evaluator
    cache.set(body, run)
  }
  return run({ candidates, columns, minima, maxima }, threshold)
}
