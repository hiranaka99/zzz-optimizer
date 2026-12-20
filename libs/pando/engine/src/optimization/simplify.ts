import type { AnyNode, Const, NumNode, StrNode, OP as TaggedOP } from '../node'
import { calculation, constant, mapBottomUp } from '../node'
import { ArrayMap, assertUnreachable } from '../util'

type OP = Exclude<TaggedOP, 'tag' | 'dtag' | 'vtag'>
const { arithmetic } = calculation
const identity = {
  sum: 0,
  prod: 1,
  min: Number.POSITIVE_INFINITY,
  max: Number.NEGATIVE_INFINITY,
}

/** Simplify `n` */
export function simplify<I extends OP>(
  n: NumNode<I>[],
  intern?: ReturnType<typeof interner<I>>
): NumNode<I>[]
export function simplify<I extends OP>(n: StrNode<I>[]): StrNode<I>[]
export function simplify<I extends OP>(n: AnyNode<I>[]): AnyNode<I>[]
export function simplify<I extends OP>(
  n: AnyNode<I>[],
  intern?: ReturnType<typeof interner<I>>
): AnyNode<I>[] {
  // Grouped bounds and leaves must agree to the last bit. Remove identities
  // and share ordered subtrees without flattening or moving constants.
  if (intern)
    return mapBottomUp(n, (node) => {
      if (node.op === 'sum' || node.op === 'prod') {
        const unit = identity[node.op]
        const x = node.x.filter(
          (term) => term.op !== 'const' || term.ex !== unit
        )
        if (!x.length) return intern(constant(unit))
        if (x.length === 1) return x[0]
        if (x.length !== node.x.length) node = { ...node, x } as NumNode<I>
      }
      return intern(node)
    })
  n = flatten(n)
  n = combineConst(n)
  n = deduplicate(n)
  return n
}

/** Combine nested `sum`/`prod`/`min`/`max`, e.g., turn `sum(..., sum(...))` into `sum(...)` */
export function flatten<I extends OP>(n: NumNode<I>[]): NumNode<I>[]
export function flatten<I extends OP>(n: StrNode<I>[]): StrNode<I>[]
export function flatten<I extends OP>(n: AnyNode<I>[]): AnyNode<I>[]
export function flatten<I extends OP>(n: AnyNode<I>[]): AnyNode<I>[] {
  return mapBottomUp(n, (n) => {
    const { op } = n
    switch (op) {
      case 'sum':
      case 'prod':
      case 'min':
      case 'max':
        if (n.x.length === 1) return n.x[0] as NumNode<I>
        if (n.x.some((x) => x.op === op)) {
          const x = n.x.flatMap((x) => (x.op === op ? x.x : [x]))
          return { ...n, x } as NumNode<I>
        }
    }
    return n
  })
}

/** Combine constants in `sum`/`prod`/`min`/`max`, e.g., turn `sum(1, 2, ...)` into `sum(3, ...)` */
export function combineConst<I extends OP>(n: NumNode<I>[]): NumNode<I>[]
export function combineConst<I extends OP>(n: StrNode<I>[]): StrNode<I>[]
export function combineConst<I extends OP>(n: AnyNode<I>[]): AnyNode<I>[]
export function combineConst<I extends OP>(n: AnyNode<I>[]): AnyNode<I>[] {
  return mapBottomUp(n, (n) => {
    const { op } = n
    switch (op) {
      case 'sum':
      case 'prod':
      case 'min':
      case 'max': {
        const constX = n.x.filter((x) => x.op === 'const') as Const<number>[]
        if (constX.length) {
          if (constX.length === 1 && constX[0].ex !== identity[op]) return n
          const varX = n.x.filter((x) => x.op !== 'const') as NumNode<I>[]
          // A later prune pass flattens adjacent sums or products. Keep the
          // grouping in a + 1 * (b + c) and a * (0 + b * c) so it cannot
          // reassociate floating-point terms and change the score.
          if (
            varX.length === 1 &&
            ((op === 'prod' && varX[0].op === 'sum') ||
              (op === 'sum' && varX[0].op === 'prod')) &&
            constX.length === 1
          )
            return n
          const constVal =
            constX.length === 1
              ? constX[0].ex
              : arithmetic[op](constX.map((x) => x.ex))

          // Vacuous const part; don't add the unnecessary const term
          if (constVal === identity[op])
            return varX.length === 1
              ? varX[0]
              : ({ ...n, x: varX } as NumNode<I>)
          return { ...n, x: [constant(constVal), ...varX] } as NumNode<I>
        }
      }
    }
    return n
  })
}

/** Keep operand order when sharing graphs before solver arithmetic is fixed.
 * Permutations of a sum or product may round differently. */
type DedupOptions = { preserveOrder?: boolean }
export function deduplicate<I extends OP>(
  n: NumNode<I>[],
  options?: DedupOptions
): NumNode<I>[]
export function deduplicate<I extends OP>(n: StrNode<I>[]): StrNode<I>[]
export function deduplicate<I extends OP>(n: AnyNode<I>[]): AnyNode<I>[]
export function deduplicate<I extends OP>(
  n: AnyNode<I>[],
  options?: DedupOptions
): AnyNode<I>[] {
  return mapBottomUp(n, interner<I>(options))
}

export function interner<I extends OP>(options?: DedupOptions) {
  type Key = string | number | undefined | string[] | number[]
  const nodeIds = new Map<AnyNode<I>, number>()
  const nodeByKey = new ArrayMap<Key, AnyNode<I>>()
  return (n: AnyNode<I>): AnyNode<I> => {
    if (nodeIds.has(n)) return n
    const { op } = n
    const xIds = n.x.map((n) => nodeIds.get(n)!)
    const brIds = n.br.map((n) => nodeIds.get(n)!)
    let key: Key[]
    switch (op) {
      case 'read': {
        const cats = Object.keys(n.tag!).sort()
        key = [op, n.ex, ...cats, ...cats.map((cat) => n.tag![cat])]
        break
      }
      case 'sum':
      case 'prod':
      case 'min':
      case 'max':
        if (!options?.preserveOrder) xIds.sort((a, b) => a - b)
        key = [op, ...xIds]
        break
      case 'thres':
      case 'custom':
      case 'sumfrac':
      case 'lookup':
      case 'subscript':
      case 'const':
        key = [op, n.ex, ...xIds, ...brIds]
        break
      case 'match':
        key = [op, n.ex, ...xIds, ...brIds.sort((a, b) => a - b)]
        break
      default:
        assertUnreachable(op)
    }

    const ref = nodeByKey.ref(key)
    if ('value' in ref) return ref.value!
    ref.value = n
    nodeIds.set(n, nodeIds.size)
    return n
  }
}
