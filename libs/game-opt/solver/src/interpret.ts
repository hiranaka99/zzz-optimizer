import {
  type AnyTagFree,
  calculation,
  type NumTagFree,
  traverse,
} from '@genshin-optimizer/pando/engine'
import type { BuildResult, Candidate, Different } from './common.js'

/** Walk a small Cartesian product without generating code or packing columns. */
export function interpret(
  nodes: NumTagFree[],
  minimum: number[],
  candidates: Candidate[][],
  topN: number,
  threshold: number,
  different?: Different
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

  const seen = new Uint32Array(steps.length)
  let iteration = 0
  function valueAt(i: number): number | string {
    if (seen[i] !== iteration) {
      seen[i] = iteration
      values[i] = step(i)
    }
    return values[i]
  }

  function step(i: number): number | string {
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
        let value = valueAt(args[0]) as number
        if (op === 'min' || op === 'max') value = Number(value)
        for (let j = 1; j < args.length; ++j) {
          const next = valueAt(args[j]) as number
          if (op === 'sum') value += next
          else if (op === 'prod') value *= next
          else if (op === 'min') value = Math.min(value, next)
          else value = Math.max(value, next)
        }
        return value
      }
      case 'sumfrac': {
        const x = valueAt(args[0]) as number
        return x / (x + (valueAt(args[1]) as number))
      }
      case 'match':
        return valueAt(
          args[valueAt(branches[0]) === valueAt(branches[1]) ? 0 : 1]
        )
      case 'thres':
        return valueAt(
          args[valueAt(branches[0]) >= valueAt(branches[1]) ? 0 : 1]
        )
      case 'lookup':
        return valueAt(args[node.ex[valueAt(branches[0])] ?? 0])
      case 'subscript':
        return node.ex[valueAt(branches[0]) as number]
      case 'custom':
        return calculation.custom(node.ex, args.map(valueAt))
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
    if (
      different &&
      build[different[0]]['$set'] === build[different[1]]['$set']
    )
      return
    ++iteration
    for (let j = 0; j < constraints.length; ++j) {
      if (minimum[j + 1] > (valueAt(constraints[j]) as number)) {
        ++failed
        return
      }
    }
    // Match storage in the compiled evaluator's Float64Array, including
    // an undefined subscript result becoming NaN.
    const value = Number(valueAt(objective))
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
