import {
  assertUnreachable,
  objFilter,
  valueString,
} from '@genshin-optimizer/common/util'
import type { CalcMeta } from '@genshin-optimizer/game-opt/engine'
import { isNamedMeta } from '@genshin-optimizer/game-opt/engine'
import type {
  FormulaStat,
  FormulaText,
} from '@genshin-optimizer/game-opt/sheet-ui'
import type { CalcResult } from '@genshin-optimizer/pando/engine'
import { statKeyTextMap } from '@genshin-optimizer/zzz/consts'
import type { Tag } from '@genshin-optimizer/zzz/formula'
import { nonFlatAndPercentStats } from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { Fragment } from 'react'
import { TagDisplay } from './components'
import {
  formulaValueKind,
  formulaValueString,
  isMultiplierQ,
} from './formulaValueKind'
import { enemyStatLabel, isHitDmgBaseQ, tagQualifierLabel } from './tagLabel'

type Output = CalcMeta<Tag, never>

/** The text of a formula, and which of its rows are factors of the damage formula */
export type DamageFormulaText = FormulaText & {
  stats: FormulaStat[]
  /**
   * The `deps` that are named factors with a breakdown. A formula that shows
   * this one by name, as a factor, lifts these into its own rows too, so the
   * DMG Multiplier inside Base DMG gets its own row in the hit's tooltip.
   */
  factorRows: FormulaText[]
}

type TextCache = Map<CalcResult<number, Output>, FormulaText>
// The same stat can appear on its own and inside a hit, with different labels.
const hitCaches = new WeakMap<TextCache, TextCache>()

/**
 * @param cache shared by the tooltips of one calculator. Only `formulaText`
 * fills it, so its entries are `DamageFormulaText`s.
 */
export function formulaText(
  data: CalcResult<number, Output>,
  cache: TextCache = new Map()
): DamageFormulaText {
  if (!data.meta.tag?.name) return format(data, cache, false)
  let hits = hitCaches.get(cache)
  if (!hits) hitCaches.set(cache, (hits = new Map()))
  return format(data, hits, true)
}

function format(
  data: CalcResult<number, Output>,
  cache: TextCache,
  inHit: boolean
): DamageFormulaText {
  const old = cache.get(data) as DamageFormulaText | undefined
  if (old) return old
  const {
    val,
    meta: { op, ops },
  } = data
  const usedTag = nameTag(data)
  const valueKind = formulaValueKind(usedTag)
  const displayVal = formulaValueString(val, valueKind)

  const deps = new Set<FormulaText>()
  const factorRows = new Set<FormulaText>()
  const stats = new Set<FormulaStat>()
  function getString(
    ops: CalcResult<number, Output>[],
    prec: number
  ): ReactNode[] {
    return ops.map((op, i) => {
      const text = format(op, cache, inHit)
      if (text.name) {
        deps.add(text)
        if (text.stat) stats.add(text.stat)
        if (isFactorRow(op)) {
          factorRows.add(text)
          for (const row of text.factorRows) {
            deps.add(row)
            factorRows.add(row)
          }
        }
        return text.name
      }
      text.deps.forEach((dep) => deps.add(dep))
      text.factorRows.forEach((row) => factorRows.add(row))
      text.stats.forEach((stat) => stats.add(stat))
      return text.prec >= prec ? (
        text.formula
      ) : (
        <span key={i}>({text.formula})</span>
      )
    })
  }
  /** `x × y`, where a factor 1/n reads as a division: `x / n` */
  function product(ops: CalcResult<number, Output>[]): ReactNode {
    const divisors = ops.map(wholeDivisor)
    const factors = ops.filter((_, i) => divisors[i] === undefined)
    if (!factors.length) return joined(getString(ops, details.prod.prec), ' × ')
    return (
      <>
        {joined(getString(factors, details.prod.prec), ' × ')}
        {divisors.map(
          (n, i) => n !== undefined && <Fragment key={i}> / {n}</Fragment>
        )}
      </>
    )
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
            else term = product(negated)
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
      prec = details.prod.prec
      formula = <span>{product(ops)}</span>
      break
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
        <FormulaName tag={labelTag(data, usedTag, inHit)} /> {displayVal}
      </span>
    )
    sheet = undefined
  }

  const result: DamageFormulaText = {
    name,
    formula,
    prec,
    sheet,
    deps: [...deps],
    factorRows: [...factorRows],
    stats: [...stats],
  }
  const stat: FormulaStat = {
    name,
    tag: data.meta.tag!,
    format: (value) => formulaValueString(value, valueKind),
  }
  if (isTraceable(data)) result.stat = stat
  else if (isUnnamedEnemyMult(data)) result.stats = [...stats, stat]
  cache.set(data, result)
  return result
}

/**
 * Whether `data` is a named factor of the damage formula with a breakdown (a
 * multiplier, or a hit's Base DMG), rather than a stat or constant that goes
 * into one. The rows of stats are not lifted: tracing a stat to its sources is
 * a different breakdown. Nor are those of a DMG Multiplier's Base and Growth,
 * which its own row shows.
 */
function isFactorRow(data: CalcResult<number, Output>): boolean {
  if (data.meta.op === 'const' || !nameTag(data)) return false
  const { qt, q } = data.meta.tag!
  if (qt === 'dmg') return isMultiplierQ(q!)
  return qt === 'formula' && isHitDmgBaseQ(q!)
}

/**
 * Stats that are a sum of their bonuses, so they open into a plain list of
 * sources. This leaves out stats with a percentage and a flat part, like ATK,
 * and Sheer Force, which comes from other stats.
 */
const additiveStats: ReadonlySet<string> = new Set(
  nonFlatAndPercentStats.filter((q) => q !== 'sheerForce')
)
const cappedStats: ReadonlySet<string> = new Set([
  'cappedCrit_',
  'anom_cappedCrit_',
])

/** Whether `data` is a stat of a squad member or the enemy that can be opened. */
function isTraceable(data: CalcResult<number, Output>): boolean {
  const { et, qt, q } = nameTag(data) ? data.meta.tag! : {}
  if (q && et === 'enemy') return qt === 'common'
  if (!q || (et !== 'own' && et !== 'target')) return false
  if (qt === 'common') return cappedStats.has(q)
  return (
    (qt === 'initial' || qt === 'combat' || qt === 'final') &&
    additiveStats.has(q)
  )
}

/**
 * Whether `data` is a Stun DMG Multiplier that shows the parts of the enemy's
 * own multiplier, e.g. `1.500 + 0.350`, but not its name. The calculator leaves
 * the name out once that has several sources and nothing is added to it. The
 * enemy value then has no text to open, so the hit's multiplier opens instead.
 */
function isUnnamedEnemyMult(data: CalcResult<number, Output>): boolean {
  const { qt, q } = nameTag(data) ? data.meta.tag! : {}
  return (
    qt === 'dmg' &&
    q === 'stunned_mult_' &&
    !data.meta.ops.some((op) => nameTag(op)?.et === 'enemy')
  )
}

function FormulaName({ tag }: { tag: Tag }) {
  if (tag.et === 'enemy') return <span>{enemyStatLabel(tag)}</span>
  // "Physical Basic DMG Bonus", in the order of the tooltip's header chips
  if (tag.q === 'dmg_')
    return <span>{tagQualifierLabel(tag, statKeyTextMap['dmg_']!)}</span>
  return <TagDisplay tag={tag} />
}

const details = {
  sum: { prec: 1 },
  prod: { prec: 2 },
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
 * The whole number `n` (10 or more) that an unnamed constant `1/n` stands
 * for, so `x × 0.017` reads `x / 59`, which shows how the value comes about
 */
function wholeDivisor(data: CalcResult<number, Output>): number | undefined {
  if (data.meta.op !== 'const' || nameTag(data) || data.val <= 0)
    return undefined
  const n = Math.round(1 / data.val)
  return n >= 10 && Math.abs(1 / data.val - n) < 1e-9 * n ? n : undefined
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
 * The header already shows the hit qualifiers. Shared stat reads can drop
 * the hit name, so carry the display context down from the formula root.
 */
const hitQualifiers: ReadonlySet<keyof Tag> = new Set<keyof Tag>([
  'name',
  'attribute',
  'damageType1',
  'damageType2',
  'skillType1',
  'skillType2',
])

function labelTag(
  data: CalcResult<number, Output>,
  usedTag: Tag,
  inHit: boolean
): Tag {
  const { tag } = data.meta
  if (!tag || (!tag.name && !tag.damageType1 && !(inHit && tag.et === 'own')))
    return usedTag
  const label = objFilter(
    usedTag,
    (_, k) => !hitQualifiers.has(k as keyof Tag)
  ) as Tag
  if (label.q !== 'dmg_') return label
  // `dmg_` is the DMG Bonus that the hit's attribute and damage types select,
  // next to the generic DMG Bonus of every hit (`common_dmg_`). They tell the
  // two apart, so it keeps them, whether or not any bonus applies.
  const { attribute, damageType1, damageType2 } = tag
  return objFilter(
    { ...label, attribute, damageType1, damageType2 },
    (v) => v != null
  ) as Tag
}

/** The part of `data`'s tag that names it, if it is a named node. */
function nameTag(data: CalcResult<number, Output>): Tag | undefined {
  const { tag, usedCats, categoryBits } = data.meta
  if (!isNamedMeta(data.meta)) return undefined
  return objFilter(tag!, (_, k) => !!(usedCats & categoryBits[k]!)) as Tag
}
