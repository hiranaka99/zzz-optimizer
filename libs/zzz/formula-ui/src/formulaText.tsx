import {
  assertUnreachable,
  objFilter,
  valueString,
} from '@genshin-optimizer/common/util'
import type { CalcMeta } from '@genshin-optimizer/game-opt/engine'
import type { FormulaText } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CalcResult } from '@genshin-optimizer/pando/engine'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { isHitDmgQ } from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { Fragment } from 'react'
import { TagDisplay } from './components'
import { formulaValueKind, formulaValueString } from './formulaValueKind'
import { enemyStatLabel } from './tagLabel'

type Output = CalcMeta<Tag, never>

/**
 * Named factors of the damage formula that have a breakdown. A row for one of
 * these also brings the rows of the factors nested in it, so the DMG
 * Multiplier inside Base DMG gets its own row in the hit's tooltip.
 */
const factorRows = new WeakSet<FormulaText>()

export function formulaText(
  data: CalcResult<number, Output>,
  cache: Map<CalcResult<number, Output>, FormulaText> = new Map()
): FormulaText {
  const old = cache.get(data)
  if (old) return old
  const {
    val,
    meta: { op, ops },
  } = data
  const usedTag = nameTag(data)
  const displayVal = formulaValueString(val, formulaValueKind(usedTag))

  const deps = new Set<FormulaText>()
  function getString(
    ops: CalcResult<number, Output>[],
    prec: number
  ): ReactNode[] {
    return ops.map((op, i) => {
      const text = formulaText(op, cache)
      if (text.name) {
        deps.add(text)
        if (factorRows.has(text))
          text.deps.forEach((dep) => factorRows.has(dep) && deps.add(dep))
        return text.name
      }
      text.deps.forEach((dep) => deps.add(dep))
      return text.prec >= prec ? (
        text.formula
      ) : (
        <span key={i}>({text.formula})</span>
      )
    })
  }

  let formula: ReactNode,
    prec = Number.POSITIVE_INFINITY
  switch (op) {
    case 'const':
      formula = displayVal
      prec = Number.POSITIVE_INFINITY
      break
    case 'sum':
      prec = details.sum.prec
      formula = (
        <span>
          {ops.map((op, i) => {
            const negated = negatedTerm(op)
            const sign = negated ? (i ? ' − ' : '−') : i ? ' + ' : ''
            let term: ReactNode
            if (!negated) [term] = getString([op], prec)
            else if (typeof negated === 'number')
              term = valueString(negated, '')
            else term = joined(getString(negated, details.prod.prec), ' × ')
            return (
              <Fragment key={i}>
                {sign}
                {term}
              </Fragment>
            )
          })}
        </span>
      )
      break
    case 'prod':
    case 'max':
    case 'min':
      {
        const { head, joiner, end } = details[op]
        prec = details[op].prec
        formula = (
          <span>
            {head}
            {joined(getString(ops, details[op].argPrec), joiner)}
            {end}
          </span>
        )
      }
      break
    case 'sumfrac': {
      const [dem] = getString(ops, 2)
      const [num1, num2] = getString(ops, 1)

      formula = (
        <span>
          {dem} / ({num1} + {num2})
        </span>
      )
      prec = details.prod.prec
      break
    }
    default:
      assertUnreachable(op)
  }
  let name: ReactNode, sheet: string | undefined
  if (usedTag) {
    name = (
      <span>
        <FormulaName tag={labelTag(data, usedTag)} /> {displayVal}
      </span>
    )
    sheet = undefined
  }

  const result: FormulaText = {
    name,
    formula,
    prec,
    sheet,
    deps: [...new Set(deps)],
  }
  if (usedTag && op !== 'const' && isFactor(data)) factorRows.add(result)
  cache.set(data, result)
  return result
}

/**
 * Whether `data` is a factor of the damage formula (a multiplier, or a hit's
 * Base DMG), rather than a stat that goes into one. The rows of stats are not
 * lifted: tracing a stat to its sources is a different breakdown.
 */
function isFactor(data: CalcResult<number, Output>): boolean {
  const { qt, q } = data.meta.tag ?? {}
  if (!q) return false
  if (qt === 'dmg') return q !== 'mv_mult_' // DMG Multiplier Increase is a stat
  return qt === 'formula' && q.endsWith('Base') && isHitDmgQ(q.slice(0, -4))
}

function FormulaName({ tag }: { tag: Tag }) {
  if (tag.et === 'enemy') return <span>{enemyStatLabel(tag)}</span>
  return <TagDisplay tag={tag} />
}

const details = {
  sum: { prec: 1 },
  prod: { head: '', joiner: ' × ', end: '', prec: 2, argPrec: 2 },
  // Arguments are comma-separated, so they never need their own parentheses
  max: {
    head: 'max(',
    joiner: ', ',
    end: ')',
    prec: Number.POSITIVE_INFINITY,
    argPrec: 0,
  },
  min: {
    head: 'min(',
    joiner: ', ',
    end: ')',
    prec: Number.POSITIVE_INFINITY,
    argPrec: 0,
  },
} as const

function joined(nodes: ReactNode[], joiner: string): ReactNode {
  return nodes.map((x, i) => (
    <Fragment key={i}>
      {i > 0 && joiner}
      {x}
    </Fragment>
  ))
}

/**
 * A sum term that reads as a subtraction: an unnamed negative constant gives
 * its absolute value, and `-1 × x` gives the remaining factors `x`.
 */
function negatedTerm(
  data: CalcResult<number, Output>
): number | CalcResult<number, Output>[] | undefined {
  const { op, ops } = data.meta
  if (nameTag(data)) return undefined
  if (op === 'const' && data.val < 0) return -data.val
  if (op !== 'prod' || ops.length < 2) return undefined
  const minusOne = ops.findIndex(
    (x) => x.meta.op === 'const' && x.val === -1 && !nameTag(x)
  )
  if (minusOne === -1) return undefined
  return ops.filter((_, i) => i !== minusOne)
}

/**
 * Inside a hit, every read carries the hit's name, damage and skill types and
 * attribute (enemy reads drop the name but keep the damage type). The tooltip
 * header shows those as chips, so the names below it drop them: "CRIT
 * Multiplier", not "Basic CRIT Multiplier". This also keeps nested reads from
 * being labelled as the hit itself.
 */
const hitQualifiers: ReadonlySet<keyof Tag> = new Set<keyof Tag>([
  'name',
  'attribute',
  'damageType1',
  'damageType2',
  'skillType1',
  'skillType2',
])

function labelTag(data: CalcResult<number, Output>, usedTag: Tag): Tag {
  const { tag } = data.meta
  if (!tag?.name && !tag?.damageType1) return usedTag
  return objFilter(usedTag, (_, k) => !hitQualifiers.has(k as keyof Tag)) as Tag
}

/** The part of `data`'s tag that names it, if it is a named node. */
function nameTag(data: CalcResult<number, Output>): Tag | undefined {
  const { tag, usedCats } = data.meta
  if (!tag) return undefined
  const usedTag = objFilter(tag, (_, k) => usedCats.has(k as keyof Tag)) as Tag
  // Unnamed constants: `percent()` tags them misc `_`, or no category survives
  if (!usedTag.q || usedTag.q === '_') return undefined
  return usedTag
}
