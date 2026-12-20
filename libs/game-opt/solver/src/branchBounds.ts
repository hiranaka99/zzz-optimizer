import {
  type AnyTagFree,
  coversLookup,
  type NumTagFree,
} from '@genshin-optimizer/pando/engine'

type Side = 'lo' | 'hi'
type Interval = { nonNegative: boolean; get(side: Side): string }
type Options = {
  table?: (node: NumTagFree) => string
  constant?: (node: Extract<AnyTagFree, { op: 'const' }>) => string
  lookup?: (node: NumTagFree) => number[]
  minimum?: (key: string) => number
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
    minimum,
    lookup,
    integer,
    constant = (node) => String(node.ex),
  }: Options = {}
) {
  const preamble: string[] = []
  const keys: string[] = []
  const lower = new Set<number>()
  const memo = new Map<NumTagFree, Interval>()
  const declarations: string[] = []

  // Only materialize an endpoint if a parent actually uses it. In particular
  // an increasing path from a read to the objective needs only upper bounds.
  function bind(
    nonNegative: boolean,
    expression: (side: Side) => string
  ): Interval {
    const refs: Partial<Record<Side, string>> = {}
    return {
      nonNegative,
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
    return bind(
      a.nonNegative && b.nonNegative,
      (side) => `${extreme[side]}(${values})`
    )
  }

  function product(a: Interval, b: Interval): Interval {
    if (a.nonNegative && b.nonNegative)
      return bind(true, (side) => `${a.get(side)}*${b.get(side)}`)
    return corners(a, b, 'prod')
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
      nonNegative: values.every((v) => v >= 0),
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
        result = { nonNegative: node.ex >= 0, get: () => constant(node) }
        break
      case 'read': {
        const key = node.tag['q']!
        const id = keys.push(key) - 1
        result = {
          nonNegative: !!minimum && minimum(key) >= 0,
          get(side) {
            if (side === 'hi') return `b${id}`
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
            : { nonNegative: true, get: () => '1' }
          break
        }
        const nonNegative =
          node.op === 'max'
            ? args.some((a) => a.nonNegative)
            : args.every((a) => a.nonNegative)
        result = bind(nonNegative, (side) => {
          const values = args.map((a) => a.get(side))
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
        const nonNegative = arms.every((a) => a.nonNegative)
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
              result = bind(nonNegative, (side) => {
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
            result = bind(nonNegative, (side) => {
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
          nonNegative,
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
  const args = keys.map((_, i) => `a${i},b${i}`)
  return {
    keys,
    lower,
    code: `${preamble.join('')}function ${name}(${args}){${declarations.join('')}return ${upper}}`,
  }
}
