import type { AnyTagFree } from '../node'

/** Counts are sums of mutually exclusive one-hot columns over six slots. */
export type SetBudget = { keys: readonly string[] }

export function setIndicator(node: AnyTagFree, cat: string, budget: SetBudget) {
  if (node.op !== 'thres' || node.x[1].op !== 'const' || node.x[1].ex !== 0)
    return
  const [count, limit] = node.br
  if (count.op !== 'read' || limit.op !== 'const') return
  const key = count.tag[cat]!
  if ((limit.ex === 2 || limit.ex === 4) && budget.keys.includes(key))
    return { key, pieces: limit.ex }
  return
}

/** Every build has at most three pairs, OR two pairs (including the pair
 * inside a four) and one four. Retain the best reachable partial sum for
 * each capacity, adding in leaf order even when ordinary terms intervene.
 * A repeated gate is left unconstrained rather than charged twice. */
export function setSum(node: AnyTagFree, cat: string, budget?: SetBudget) {
  if (!budget || node.op !== 'sum') return
  const pairs = new Set<string>()
  const fours = new Set<string>()
  const costs = node.x.map((arg) => {
    const gate = setIndicator(arg, cat, budget)
    if (!gate) return 0
    const seen = gate.pieces === 2 ? pairs : fours
    if (seen.has(gate.key)) return 0
    seen.add(gate.key)
    return gate.pieces
  })
  const capacity = [...fours].some((key) => pairs.has(key)) ? 2 : 1
  if (fours.size <= 1 && pairs.size <= (fours.size ? capacity : 3)) return
  return function upper<T>(
    values: T[],
    zero: T,
    add: (a: T, b: T) => T,
    best: (a: T, b: T) => T
  ) {
    const plain = [zero, zero, zero, zero]
    const withFour = Array<T>(capacity + 1).fill(zero)
    for (let i = 0; i < costs.length; i++) {
      const value = values[i]
      if (costs[i] === 4) {
        for (let j = 0; j < withFour.length; j++)
          withFour[j] = best(withFour[j], add(plain[j], value))
      } else {
        for (const row of [plain, withFour])
          if (costs[i] === 2) {
            for (let j = row.length - 1; j > 0; j--)
              row[j] = best(row[j], add(row[j - 1], value))
          } else {
            for (let j = 0; j < row.length; j++) row[j] = add(row[j], value)
          }
      }
    }
    return best(plain[3], withFour[capacity])
  }
}
