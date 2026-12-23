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
import {
  hitPartIndex,
  isHitDmgQ,
  isMember,
} from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { Fragment } from 'react'
import { TagDisplay } from './components'
import {
  formulaValueKind,
  formulaValueString,
  isMultiplierQ,
} from './formulaValueKind'
import { isOpenableStat } from './nestedStats'
import { trans } from './sheetTranslate'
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
  const hit = data.meta.tag?.name
  if (!hit) return format(data, cache)
  let hits = hitCaches.get(cache)
  if (!hits) hitCaches.set(cache, (hits = new Map()))
  return format(data, hits, hit)
}

/**
 * @param outerHit the name of the hit whose formula reads `data`, if any. What
 * `data` reads belongs to the hit that `data` names, or else to the same one.
 */
function format(
  data: CalcResult<number, Output>,
  cache: TextCache,
  outerHit?: string
): DamageFormulaText {
  const old = cache.get(data) as DamageFormulaText | undefined
  if (old) return old
  const {
    val,
    meta: { op, ops },
  } = data
  const hit = outerHit && (data.meta.tag?.name ?? outerHit)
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
      const part = partOf(hit, op)
      const isShare = part !== undefined || isAttributeShareOf(hit, op)
      const text = isShare
        ? {
            ...format(op, cache, hit),
            name:
              part === undefined ? attributeDmgName(op) : partDmgName(op, part),
          }
        : format(op, cache, hit)
      if (text.name) {
        deps.add(text)
        if (text.stat) stats.add(text.stat)
        if (isShare || isFactorRow(op)) {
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
        <FormulaName tag={labelTag(data, usedTag, !!outerHit)} /> {displayVal}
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
  if (usedTag && isOpenableStat(data.meta.tag!)) result.stat = stat
  else if (isOpenableStunMult(data)) result.stats = [...stats, stat]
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
 * Whether `data` is the DMG of one attribute of `hit`, for a hit that adds up
 * two. Unlike the other hits that a Derived DMG hit reads, it has the hit's own
 * name. The rows of its factors are lifted, as the hit has no others.
 */
function isAttributeShareOf(
  hit: string | undefined,
  data: CalcResult<number, Output>
): boolean {
  const { qt, q, name } = (nameTag(data) && data.meta.tag) || {}
  return !!hit && name === hit && qt === 'formula' && isHitDmgQ(q)
}

/**
 * The index of the part of `hit` whose DMG `data` is, for a hit row that adds up
 * its parts. The rows of its factors are lifted like those of an attribute.
 */
function partOf(
  hit: string | undefined,
  data: CalcResult<number, Output>
): number | undefined {
  const { qt, q, name } = (nameTag(data) && data.meta.tag) || {}
  if (!hit || !name || qt !== 'formula' || !isHitDmgQ(q)) return undefined
  return hitPartIndex(hit, name)
}

/**
 * Names a part's DMG after the label of the part in `char_<key>.json`, e.g.
 * "Finishing Move DMG 1041.1"
 */
function partDmgName(
  { val, meta }: CalcResult<number, Output>,
  part: number
): ReactNode {
  const { src, name } = meta.tag!
  const label =
    src && name && isMember(src)
      ? trans('char', src)[1](name)
      : `Part ${part + 1}`
  return (
    <span>
      {label} DMG {formulaValueString(val, 'flat')}
    </span>
  )
}

/** Names a hit's DMG after its attribute, e.g. "Physical DMG 1041.1" */
function attributeDmgName({
  val,
  meta,
}: CalcResult<number, Output>): ReactNode {
  const label = tagQualifierLabel({ attribute: meta.tag!.attribute }, 'DMG')
  return (
    <span>
      {label} {formulaValueString(val, 'flat')}
    </span>
  )
}

/**
 * Whether `data` is a hit's Stun DMG Multiplier with more to it than the
 * enemy's, which has a text of its own to open. Buffs can add to the multiplier.
 * The calculator also leaves out the name of the enemy's once that has several
 * sources, e.g. `1.500 + 0.350`.
 */
function isOpenableStunMult(data: CalcResult<number, Output>): boolean {
  const { qt, q } = nameTag(data) ? data.meta.tag! : {}
  const [first, ...others] = data.meta.ops
  const isEnemyOnly = first && !others.length && nameTag(first)?.et === 'enemy'
  return (
    qt === 'dmg' &&
    (q === 'stunned_mult_' || q === 'direct_stunned_mult_') &&
    !isEnemyOnly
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
