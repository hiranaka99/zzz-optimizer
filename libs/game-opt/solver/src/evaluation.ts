import {
  type AnyTagFree,
  executionStr,
  type NumTagFree,
} from '@genshin-optimizer/pando/engine'
import type { BuildResult, Candidate } from './common.js'

type Input = { candidates: Candidate[][]; columns: Float64Array[] }
type Evaluation = (
  input: Input,
  threshold: number
) => {
  failed: number
  results: BuildResult[]
}

export function evaluate(
  nodes: NumTagFree[],
  minimum: number[],
  candidates: Candidate[][],
  topN: number,
  threshold: number
) {
  const columns: Float64Array[] = []
  const prefixes = candidates.map(() => '')
  const reads = new Map<string, { sum: string; depth: number }>()
  function pack(key: string) {
    const cached = reads.get(key)
    if (cached) return cached.sum
    let sum = '0'
    let depth = 0
    candidates.forEach((slot, i) => {
      let column: Float64Array | undefined
      for (let j = 0; j < slot.length; ++j) {
        const value = slot[j][key] ?? 0
        if (value === 0) continue
        column ??= new Float64Array(slot.length)
        column[j] = value
      }
      if (!column) return
      const id = columns.length
      columns.push(column)
      prefixes[i] += `const p${id}=${sum}+c${id}[i${i}];`
      sum = `p${id}`
      depth = i
    })
    reads.set(key, { sum, depth })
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
  const loops = prefixes.map(
    (prefix, i) =>
      `for(let i${i}=0;i${i}<candidates[${i}].length;++i${i}){${prefix}${declarations[i]}`
  )
  // A subwork has at most splitThreshold combinations. Keep one flat index
  // per winner and recover the original (possibly string) IDs only at the end.
  const body = `'use strict';
const {candidates,columns}=input
const ${str}
const [${columns.map((_, i) => `c${i}`)}]=columns
const scores=new Float64Array(${topN}),indices=new Uint32Array(${topN})
let failed=0,size=0,index=-1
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
return{failed,results:Array.from({length:size},(_,i)=>{
  let index=indices[i]
  const ids=[]
  for(let s=candidates.length-1;s>=0;--s){
    const slot=candidates[s]
    ids[s]=slot[index%slot.length].id
    index=Math.floor(index/slot.length)
  }
  return{value:scores[i],ids}
})}`
  const run = new Function('input', 'm', body) as Evaluation
  return run({ candidates, columns }, threshold)
}
