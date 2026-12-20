import {
  type AnyTagFree,
  coversLookup,
  type NumTagFree,
  type SetBudget,
  setSum,
} from '@genshin-optimizer/pando/engine'

type Side = 'lo' | 'hi'
type Signs = {
  nonNegative: boolean
  nonPositive: boolean
  strictlyPositive: boolean
}
type Interval = Signs & { fixed?: boolean; get(side: Side): string }

// Keep the code generator and its cache key on the same sign classification.
export function signKey(min: number, max: number) {
  if (min > 0) return '+'
  if (min >= 0) return max <= 0 ? '0' : '0+'
  return max <= 0 ? '-' : '?'
}

export function tableSign(values: (string | number)[]) {
  let min = Number.POSITIVE_INFINITY,
    max = Number.NEGATIVE_INFINITY
  for (const value of values) {
    if (typeof value !== 'number') return '?'
    min = Math.min(min, value)
    max = Math.max(max, value)
  }
  return signKey(min, max)
}

function signs(key: ReturnType<typeof signKey>): Signs {
  return {
    nonNegative: key === '+' || key === '0+' || key === '0',
    nonPositive: key === '-' || key === '0',
    strictlyPositive: key === '+',
  }
}

function union(args: Interval[]): Signs {
  return {
    nonNegative: args.every((a) => a.nonNegative),
    nonPositive: args.every((a) => a.nonPositive),
    strictlyPositive: args.every((a) => a.strictlyPositive),
  }
}

const opposite = { lo: 'hi', hi: 'lo' } as const
type Options = {
  setBudget?: SetBudget | undefined
  table?: (node: NumTagFree) => string
  constant?: (node: Extract<AnyTagFree, { op: 'const' }>) => string
  lookup?: (node: NumTagFree) => number[]
  minimum?: (key: string) => number
  maximum?: (key: string) => number
  integer?: (node: AnyTagFree) => boolean
}

const extreme = { lo: 'Math.min', hi: 'Math.max' }

// Generate one upper-bound function per expression, shared by every loop
// depth. Interval arithmetic allows the same read to occur with either sign.
export function compileBound(
  root: NumTagFree,
  name: string,
  {
    table,
    setBudget,
    minimum,
    maximum,
    lookup,
    integer,
    constant = (node) => String(node.ex),
  }: Options = {}
) {
  const preamble: string[] = []
  const keys: string[] = []
  const lower = new Set<number>()
  const higher = new Set<number>()
  const memo = new Map<NumTagFree, Interval>()
  const declarations: string[] = []

  // Only materialize an endpoint if a parent actually uses it. In particular
  // an increasing path from a read to the objective needs only upper bounds.
  function bind(sign: Signs, expression: (side: Side) => string): Interval {
    const refs: Partial<Record<Side, string>> = {}
    return {
      ...sign,
      get(side) {
        if (refs[side]) return refs[side]
        const value = expression(side)
        const ref = `v${declarations.length}`
        declarations.push(`const ${ref}=${value};`)
        return (refs[side] = ref)
      },
    }
  }

  function corners(a: Interval, b: Interval, op: 'prod' | 'sumfrac'): Interval {
    // Keep x paired with the same x in the denominator, as in RangePlan.
    const values = [a.get('lo'), a.get('hi')].flatMap((x) =>
      [b.get('lo'), b.get('hi')].map((y) =>
        op === 'prod' ? `${x}*${y}` : `${x}/(${x}+${y})`
      )
    )
    return bind(signs('?'), (side) => `${extreme[side]}(${values})`)
  }

  function product(a: Interval, b: Interval): Interval {
    if (
      (!a.nonNegative && !a.nonPositive && !b.fixed) ||
      (!b.nonNegative && !b.nonPositive && !a.fixed)
    )
      return corners(a, b, 'prod')
    return bind(
      {
        nonNegative:
          (a.nonNegative && b.nonNegative) || (a.nonPositive && b.nonPositive),
        nonPositive:
          (a.nonNegative && b.nonPositive) || (a.nonPositive && b.nonNegative),
        // Positive factors can underflow to zero.
        strictlyPositive: false,
      },
      (side) =>
        `${a.get(b.nonPositive ? opposite[side] : side)}*${b.get(a.nonPositive ? opposite[side] : side)}`
    )
  }

  function subscript(
    index: Interval,
    node: NumTagFree,
    values: number[]
  ): Interval {
    const lo = index.get('lo'),
      hi = index.get('hi')
    const id = declarations.length
    const ref = table?.(node) ?? `${name}Table${id}`
    const selector = node.op === 'lookup' ? node.br[0] : node
    const fixed =
      selector.op === 'subscript' && integer?.(selector)
        ? ''
        : ` && ${lo}===${hi} && Number.isInteger(${lo})`
    if (!table) preamble.push(`const ${ref}=[${values}];`)
    // Reserve a single scan even when a signed parent needs both extrema.
    // A fixed W-Engine index only needs the first access.
    declarations.push('')
    const sides: Side[] = []
    return {
      ...signs(tableSign(values)),
      get(side) {
        if (!sides.includes(side)) {
          sides.push(side)
          declarations[id] = `
            const start${id}=${lo};
            if(!(${lo}>=0 && ${hi}<${ref}.length${fixed}))return Infinity;
            ${sides.map((s) => `let ${s}${id}=${ref}[start${id}];`).join('')}
            for(let i=start${id}+1;i<=${hi};++i){
              const v=${ref}[i];
              ${sides.map((s) => `${s}${id}=${extreme[s]}(${s}${id},v);`).join('')}
            }
            if(Number.isNaN(${side}${id}))return Infinity;`
        }
        return `${side}${id}`
      },
    }
  }

  function range(node: NumTagFree): Interval | undefined {
    const cached = memo.get(node)
    if (cached) return cached
    let result: Interval
    switch (node.op) {
      case 'const':
        result = {
          ...signs(signKey(node.ex, node.ex)),
          fixed: !Number.isNaN(node.ex),
          get: () => constant(node),
        }
        break
      case 'read': {
        const key = node.tag['q']!
        const id = keys.push(key) - 1
        result = {
          ...signs(
            signKey(
              minimum?.(key) ?? Number.NEGATIVE_INFINITY,
              maximum?.(key) ?? Number.POSITIVE_INFINITY
            )
          ),
          get(side) {
            if (side === 'hi') {
              higher.add(id)
              return `b${id}`
            }
            lower.add(id)
            return `a${id}`
          },
        }
        break
      }
      case 'prod':
      case 'sum':
      case 'min':
      case 'max': {
        const args: Interval[] = []
        for (const arg of node.x) {
          const next = range(arg)
          if (!next) return
          args.push(next)
        }
        if (node.op === 'prod') {
          result = args.length
            ? args.reduce(product)
            : { ...signs('+'), get: () => '1' }
          break
        }
        const sign = union(args)
        if (node.op === 'max') {
          sign.nonNegative = args.some((a) => a.nonNegative)
          sign.strictlyPositive = args.some((a) => a.strictlyPositive)
        } else if (node.op === 'min') {
          sign.nonPositive = args.some((a) => a.nonPositive)
        } else {
          sign.strictlyPositive =
            sign.nonNegative && args.some((a) => a.strictlyPositive)
        }
        result = bind(sign, (side) => {
          const values = args.map((a) => a.get(side))
          const cap = side === 'hi' && setSum(node, 'q', setBudget)
          if (cap) {
            const save = (expr: string) => {
              const ref = `v${declarations.length}`
              declarations.push(`const ${ref}=${expr};`)
              return ref
            }
            return cap(
              values,
              '0',
              (a, b) => save(`${a}+${b}`),
              (a, b) => save(`Math.max(${a},${b})`)
            )
          }
          return node.op === 'sum'
            ? values.join('+') || '0'
            : `Math.${node.op}(${values})`
        })
        break
      }
      case 'match':
      case 'thres':
      case 'lookup': {
        // A static lookup indexed through a string table is itself a
        // numeric table. Only entries in the prefix's index range matter.
        if (node.op === 'lookup') {
          const selector = node.br[0]
          const values = node.x
          if (
            selector.op === 'subscript' &&
            values.every((arg) => arg.op === 'const')
          ) {
            const ex =
              lookup?.(node) ??
              selector.ex.map(
                (key) => values[node.ex[key] ?? 0]?.ex ?? Number.NaN
              )
            const index = range(selector.br[0])
            if (index) {
              result = subscript(index, node, ex)
              break
            }
          }
        }
        // RangePlan takes the union of possible arms. A lookup without
        // an explicit fallback stores a NaN placeholder at index zero.
        const arms: Interval[] = []
        for (const [i, arg] of node.x.entries()) {
          if (!i && node.op === 'lookup' && coversLookup(node)) continue
          const arm = range(arg)
          if (!arm) return
          arms.push(arm)
        }
        if (!arms.length) return
        const sign = union(arms)
        if (node.op === 'match') {
          const [a, b] = node.br
          const [test, literal] = a.op === 'const' ? [b, a] : [a, b]
          if (
            literal.op === 'const' &&
            typeof literal.ex === 'number' &&
            (test.op === 'read' ||
              test.op === 'sum' ||
              test.op === 'prod' ||
              test.op === 'min' ||
              test.op === 'max' ||
              test.op === 'sumfrac')
          ) {
            const value = range(test)
            if (value) {
              const lo = value.get('lo'),
                hi = value.get('hi'),
                target = constant(literal)
              result = bind(sign, (side) => {
                const eq = arms[0].get(side),
                  ne = arms[1].get(side)
                return `${lo}===${target}&&${hi}===${target}?${eq}:${hi}<${target}||${lo}>${target}?${ne}:${extreme[side]}(${eq},${ne})`
              })
              break
            }
          }
        }
        // Resolve thresholds when the prefix forces an arm (in particular,
        // count-gated W-Engine tables). Otherwise retain the union.
        const [yes, no] = node.x
        if (node.op === 'thres') {
          const a = range(node.br[0])
          const b = range(node.br[1])
          if (a && b) {
            result = bind(sign, (side) => {
              if (
                yes.op !== 'const' ||
                no.op !== 'const' ||
                Number.isNaN(yes.ex) ||
                Number.isNaN(no.ex)
              ) {
                const ge = arms[0].get(side),
                  lt = arms[1].get(side)
                return `${a.get('lo')}>=${b.get('hi')}?${ge}:${a.get('hi')}<${b.get('lo')}?${lt}:${extreme[side]}(${ge},${lt})`
              }
              // A fixed bonus only needs the more favorable arm's reachability.
              const preferYes = side === 'hi' ? yes.ex >= no.ex : yes.ex < no.ex
              return preferYes
                ? `${a.get('hi')}<${b.get('lo')}?${constant(no)}:${constant(yes)}`
                : `${a.get('lo')}>=${b.get('hi')}?${constant(yes)}:${constant(no)}`
            })
            break
          }
        }
        result = bind(
          sign,
          (side) => `${extreme[side]}(${arms.map((a) => a.get(side))})`
        )
        break
      }
      case 'subscript': {
        const index = range(node.br[0])
        if (!index) return
        result = subscript(index, node, node.ex)
        break
      }
      case 'sumfrac': {
        const a = range(node.x[0])
        const b = range(node.x[1])
        if (!a || !b) return
        if (
          a.nonNegative &&
          b.nonNegative &&
          (a.strictlyPositive || b.strictlyPositive)
        ) {
          result = bind(signs('0+'), (side) => {
            const x = a.get(side)
            const y = b.get(opposite[side])
            const ratio = `${x}/(${x}+${y})`
            if (a.fixed) return ratio
            // x/(x+y) is monotone in y for fixed x. With varying x, rounding
            // the addition and division can reverse neighboring quotients.
            // Allow two rounding errors at each end of the unit interval,
            // falling back to the full side if the denominator overflows.
            const margin = 4 * Number.EPSILON
            return side === 'hi'
              ? `${x}+${y}===Infinity?1:Math.min(1,${ratio}+${margin})`
              : `${a.get('hi')}+${y}===Infinity?0:Math.max(0,${ratio}-${margin})`
          })
          break
        }
        // A pole within the interval invalidates corner bounds.
        declarations.push(
          `if(${a.get('lo')}+${b.get('lo')}<=0 && ${a.get('hi')}+${b.get('hi')}>=0)return Infinity;`
        )
        result = corners(a, b, 'sumfrac')
        break
      }
      default:
        // Never extrapolate across an arbitrary custom operation.
        return
    }
    memo.set(node, result)
    return result
  }

  const upper = range(root)?.get('hi')
  if (!upper) return
  const args: { key: string; side: Side; name: string }[] = []
  keys.forEach((key, i) => {
    if (lower.has(i)) args.push({ key, side: 'lo', name: `a${i}` })
    if (higher.has(i)) args.push({ key, side: 'hi', name: `b${i}` })
  })
  return {
    args,
    code: `${preamble.join('')}function ${name}(${args.map((a) => a.name)}){${declarations.join('')}return ${upper}}`,
  }
}
