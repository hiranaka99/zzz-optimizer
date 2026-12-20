import {
  type AnyTagFree,
  calculation,
  type NumTagFree,
  traverse,
} from '@genshin-optimizer/pando/engine'
import type { BuildResult, Candidate } from './common.js'

/** Walk a small Cartesian product without generating code or packing columns. */
export function interpret(
  nodes: NumTagFree[],
  minimum: number[],
  candidates: Candidate[][],
  topN: number,
  threshold: number
) {
  const build: Candidate[] = []
  const values: (number | string)[] = []
  const ids = new Map<AnyTagFree, number>()
  const id = (node: AnyTagFree) => ids.get(node)!
  const steps: { node: AnyTagFree; args: number[]; branches: number[] }[] = []
  const filters = nodes.slice(1, minimum.length)
  traverse([...filters, nodes[0]], (node, visit) => {
    node.x.forEach(visit)
    node.br.forEach(visit)
    ids.set(node, steps.length)
    steps.push({ node, args: node.x.map(id), branches: node.br.map(id) })
  })
  const constraints = filters.map(id)
  const objective = id(nodes[0])

  function step(i: number) {
    const { node, args, branches } = steps[i]
    switch (node.op) {
      case 'const':
        return node.ex
      case 'read': {
        let sum = 0
        const key = node.tag['q']!
        for (const candidate of build) sum += candidate[key] ?? 0
        return sum
      }
      case 'sum':
      case 'prod':
      case 'min':
      case 'max': {
        const op = node.op
        if (!args.length) return calculation.arithmetic[op]([])
        // Start with the first operand just like generated JS, including -0.
        let value = values[args[0]] as number
        if (op === 'min' || op === 'max') value = Number(value)
        for (let j = 1; j < args.length; ++j) {
          const next = values[args[j]] as number
          if (op === 'sum') value += next
          else if (op === 'prod') value *= next
          else if (op === 'min') value = Math.min(value, next)
          else value = Math.max(value, next)
        }
        return value
      }
      case 'sumfrac': {
        const x = values[args[0]] as number
        return x / (x + (values[args[1]] as number))
      }
      case 'match':
        return values[args[values[branches[0]] === values[branches[1]] ? 0 : 1]]
      case 'thres':
        return values[args[values[branches[0]] >= values[branches[1]] ? 0 : 1]]
      case 'lookup':
        return values[args[node.ex[values[branches[0]]] ?? 0]]
      case 'subscript':
        return node.ex[values[branches[0]] as number]
      case 'custom':
        return calculation.custom(
          node.ex,
          args.map((j) => values[j])
        )
    }
  }

  let failed = 0
  const results: BuildResult[] = []
  function visit(slot: number) {
    if (slot < candidates.length) {
      for (const candidate of candidates[slot]) {
        build[slot] = candidate
        visit(slot + 1)
      }
      return
    }
    // Visit constraints first, computing shared dependencies only once.
    let i = 0
    for (let j = 0; j < constraints.length; ++j) {
      const end = constraints[j]
      for (; i <= end; ++i) values[i] = step(i)
      if (minimum[j + 1] > (values[end] as number)) {
        ++failed
        return
      }
    }
    for (; i <= objective; ++i) values[i] = step(i)
    // Match storage in the compiled evaluator's Float64Array, including
    // an undefined subscript result becoming NaN.
    const value = Number(values[objective])
    if (value < threshold || (results.length === topN && value === threshold))
      return
    let rank = Math.min(results.length, topN - 1)
    while (rank > 0 && results[rank - 1].value < value) --rank
    results.splice(rank, 0, { value, ids: build.map((c) => c.id) })
    if (results.length > topN) results.pop()
    if (results.length === topN) threshold = results[topN - 1].value
  }
  visit(0)
  return { failed, skipped: 0, results }
}
