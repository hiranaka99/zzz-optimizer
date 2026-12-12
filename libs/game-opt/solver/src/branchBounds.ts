import type { NumTagFree } from '@genshin-optimizer/pando/engine'

type Interval = [lo: string, hi: string]

// Generate one upper-bound function per expression, shared by every loop
// depth. Interval arithmetic allows the same read to occur with either sign.
export function compileBound(root: NumTagFree, name: string) {
  const keys: string[] = []
  const memo = new Map<NumTagFree, Interval>()
  const declarations: string[] = []

  function bind(lo: string, hi: string): Interval {
    const id = declarations.length
    declarations.push(`const l${id}=${lo},h${id}=${hi};`)
    return [`l${id}`, `h${id}`]
  }

  function corners(a: Interval, b: Interval, op: 'prod' | 'sumfrac'): Interval {
    // Keep x paired with the same x in the denominator, as in RangePlan.
    const values = a.flatMap((x) =>
      b.map((y) => (op === 'prod' ? `${x}*${y}` : `${x}/(${x}+${y})`))
    )
    return bind(`Math.min(${values})`, `Math.max(${values})`)
  }

  function range(node: NumTagFree): Interval | undefined {
    const cached = memo.get(node)
    if (cached) return cached
    let result: Interval
    switch (node.op) {
      case 'const':
        result = [String(node.ex), String(node.ex)]
        break
      case 'read': {
        const id = keys.push(node.tag['q']!) - 1
        result = [`a${id}`, `b${id}`]
        break
      }
      case 'sum':
      case 'min':
      case 'max': {
        const args: Interval[] = []
        for (const arg of node.x) {
          const next = range(arg)
          if (!next) return
          args.push(next)
        }
        const combine = (values: string[]) =>
          node.op === 'sum'
            ? values.join('+') || '0'
            : `Math.${node.op}(${values})`
        result = bind(
          combine(args.map((x) => x[0])),
          combine(args.map((x) => x[1]))
        )
        break
      }
      case 'sumfrac': {
        const a = range(node.x[0])
        const b = range(node.x[1])
        if (!a || !b) return
        const denominator = bind(`${a[0]}+${b[0]}`, `${a[1]}+${b[1]}`)
        // A pole within the interval invalidates corner bounds.
        declarations.push(
          `if(${denominator[0]}<=0 && ${denominator[1]}>=0)return Infinity;`
        )
        result = corners(a, b, 'sumfrac')
        break
      }
      case 'prod': {
        let product: Interval | undefined
        for (const arg of node.x) {
          const next = range(arg)
          if (!next) return
          product = product ? corners(product, next, 'prod') : next
        }
        result = product ?? ['1', '1']
        break
      }
      default:
        // Never extrapolate across an arbitrary operation or a discrete branch.
        return
    }
    memo.set(node, result)
    return result
  }

  const bounds = range(root)
  if (!bounds) return
  const args = keys.map((_, i) => `a${i},b${i}`)
  return {
    keys,
    code: `function ${name}(${args}){${declarations.join('')}return ${bounds[1]}}`,
  }
}
