import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import type { CharacterData } from './character'
import { filterUnbuffedKits } from './character'

type SkillAbility =
  CharacterData['skills'][keyof CharacterData['skills']]['Description'][number]
type SkillDisplayRow = NonNullable<SkillAbility['Param']>[number]
type SkillData = NonNullable<SkillDisplayRow['Param']>[string]

/** One skill of a hit row, taken `factor` times. */
export type HitTerm = { skillId: string; factor: number; data: SkillData }
/** A hit as the in-game skill screen lists it: the sum of its terms. */
export type HitRow = { label: string; terms: HitTerm[] }

/**
 * Agents whose sheets still expect one hit per raw skill ID instead of one per
 * in-game row. #522 and #523 migrate them, which empties this list and removes
 * `rawSkillRows` with it.
 */
export const rawSkillRowAgents: ReadonlySet<CharacterKey> = new Set([
  // #522
  'AstraYao',
  'Billy',
  'Cissia',
  'Corin',
  'Ellen',
  'Grace',
  'Kafka',
  // #523
  'Lycaon',
  'Manato',
  'Miyabi',
  'NangongYu',
  'Nicole',
  'Qingyi',
  'Sunna',
])

// A skill's DMG (1001) or Daze (1002) Multiplier, e.g. `{Skill:1311006, Prop:1001} * 4`.
const hitMultiplier = /\{\s*Skill:\s*\d+\s*,\s*Prop:\s*100[12]\s*\}/

/**
 * The hits in an ability's in-game display table, in display order. Costs,
 * durations and buffs are left out: they show a constant or a `{CAL:...}`
 * formula instead of a skill's multiplier.
 */
export function getHitRows(
  charKey: CharacterKey,
  { Name, Param }: SkillAbility
): HitRow[] {
  const displayRows = (Param ?? [])
    .filter(filterUnbuffedKits)
    .filter(({ Desc }) => hitMultiplier.test(Desc))
  if (rawSkillRowAgents.has(charKey)) return rawSkillRows(displayRows)
  try {
    return pairDisplayRows(displayRows)
  } catch (e) {
    throw new Error(`${charKey}: ${Name}: ${(e as Error).message}`)
  }
}

function rowLabel(name: string) {
  return name.replace(/\s*(DMG Multiplier|Daze Multiplier)/, '').trim()
}

/** One hit per raw skill ID, labelled by position. */
function rawSkillRows(displayRows: SkillDisplayRow[]): HitRow[] {
  const labels = [...new Set(displayRows.map(({ Name }) => rowLabel(Name)))]
  const skills = new Map<string, SkillData>()
  for (const { Param } of displayRows)
    for (const [skillId, data] of Object.entries(Param ?? {}))
      if (!skills.has(skillId)) skills.set(skillId, data)
  return [...skills].map(([skillId, data], i) => ({
    label: labels[i] ?? `${i}`,
    terms: [{ skillId, factor: 1, data }],
  }))
}

/** The game lists a hit's DMG and its Daze as two rows. Join them into one hit. */
function pairDisplayRows(displayRows: SkillDisplayRow[]): HitRow[] {
  const rows = displayRows.map((row) => {
    const { prop, factors } = parseExpression(row.Desc)
    return {
      prop,
      expression: JSON.stringify([...factors]),
      label: rowLabel(row.Name),
      terms: [...factors].map(([skillId, factor]) => {
        const data = row.Param?.[skillId]
        if (!data) throw new Error(`no data for skill ${skillId}`)
        return { skillId, factor, data }
      }),
    }
  })
  const dmgRows = rows.filter(({ prop }) => prop === '1001')
  const hits = rows.filter(({ prop, expression, label }) => {
    if (prop === '1001') return true
    const sameLabel = dmgRows.find((dmg) => dmg.label === label)
    if (sameLabel && sameLabel.expression !== expression)
      throw new Error(`DMG and Daze of "${label}" differ`)
    // The two labels can differ, e.g. "Charged Attack" and "Charged".
    return !dmgRows.some((dmg) => dmg.expression === expression)
  })
  if (new Set(hits.map(({ label }) => label)).size !== hits.length)
    throw new Error('two hits share a label')
  return hits.map(({ label, terms }) => ({ label, terms }))
}

/**
 * Parses a sum of skill multipliers, each optionally multiplied or divided,
 * e.g. `{{Skill:1191027, Prop:1001}*3+{Skill:1191028, Prop:1001}*6}`.
 */
function parseExpression(text: string) {
  const tokens = text.match(/\{\s*Skill:[^{}]*\}|[{}+*/]|[^\s{}+*/]+/g) ?? []
  const props = new Set<string>()
  const fail = (): never => {
    throw new Error(`cannot parse "${text}"`)
  }

  function sum() {
    const factors = product()
    while (tokens[0] === '+') {
      tokens.shift()
      for (const [skillId, factor] of product())
        factors.set(skillId, (factors.get(skillId) ?? 0) + factor)
    }
    return factors
  }
  function product() {
    const factors = operand()
    while (tokens[0] === '*' || tokens[0] === '/') {
      const operator = tokens.shift()
      const count = Number(tokens.shift())
      if (!(count > 0)) fail()
      for (const [skillId, factor] of factors)
        factors.set(skillId, operator === '*' ? factor * count : factor / count)
    }
    return factors
  }
  function operand(): Map<string, number> {
    const token = tokens.shift()
    if (token === '{') {
      const factors = sum()
      if (tokens.shift() !== '}') fail()
      return factors
    }
    const [, skillId, prop] =
      token?.match(/^\{\s*Skill:\s*(\d+)\s*,\s*Prop:\s*(100[12])\s*\}$/) ??
      fail()
    props.add(prop)
    return new Map([[skillId, 1]])
  }

  const factors = sum()
  if (tokens.length || props.size !== 1) fail()
  return { prop: [...props][0], factors }
}
