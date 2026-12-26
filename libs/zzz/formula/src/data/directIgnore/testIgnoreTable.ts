import { detach, read } from '@genshin-optimizer/pando/engine'
import type {
  AttributeKey,
  CharacterKey,
  WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import {
  getWengineBaseStat,
  getWengineStat,
} from '@genshin-optimizer/zzz/stats/wengine'
import { describe, expect, it } from 'vitest'
import {
  type Calculator,
  own,
  ownBuff,
  type TagMapNodeEntries,
  toTag,
  validateFormulaRef,
  wengineTagMapNodeEntries,
} from '../..'
import { isHitDmgQ } from '../../formulaMeta'
import { type SquadMember, squadCalculator } from '../char/testSquad'
import { conditionalEntries, type Tag } from '../util'

/** A listed Optimize target, by the member that lists it and its name */
export type ListedHit = readonly [member: CharacterKey, name: string]

/** A hit and how much the ignore raises it, e.g. `resGain(0.15)` */
type HitGain = readonly [...ListedHit, gain: number]

/**
 * One RES or DEF ignore. The runner compares the same squad with the ignore on
 * and off, so `squad` and `extra` must change nothing else that affects damage,
 * unless the gains include it.
 * CRITs are off, so a CRIT buff that comes with the ignore is fine.
 */
type IgnoreSource = {
  /** Test name, e.g. `Robin M1` */
  source: string
  /**
   * The ignore in a member's buff list, e.g. `['Billy', 'm1_defIgn_', 0.2]`.
   * It must show `value` when on, and be 0 or unlisted when off.
   */
  listed: readonly [member: CharacterKey, buff: string, value: number]
  squad: (on: boolean) => readonly SquadMember[]
  /** Entries outside any member: Windswept, enemy RES, a W-Engine's toggle */
  extra?: (on: boolean) => TagMapNodeEntries
}

/** An ignore that covers direct hits only */
export type DirectIgnoreRow = IgnoreSource & {
  /** Standard, Sheer and Sharp hits. Gain 1 is a hit it must leave alone. */
  direct: readonly HitGain[]
  /**
   * Anomaly damage it must leave alone, which must be above 0. The runner also
   * checks any other Anomaly damage the squad lists.
   */
  anomaly: readonly ListedHit[]
}

/** An ignore that covers Anomaly damage too. Gain 1 is as above. */
export type SharedIgnoreRow = IgnoreSource & {
  direct: readonly HitGain[]
  anomaly: readonly HitGain[]
}

/** `squadCalculator` gives the enemy 10% Fire RES */
export const fireRes = 0.1

export const windswept = conditionalEntries(
  'anomaly',
  'Velina',
  null
)('windswept', 1)

/** A character's ID, as the conditionals that pick a squad member store it */
export const characterId = (key: CharacterKey) =>
  Number(getCharacterMeta(key).id)

/** Her Ultimate triggers the Abloom of the squad's Anomalies */
export const phoenix: SquadMember = {
  key: 'Phoenix',
  conds: { ultAbloom: 1 },
}

/**
 * `agent` with Velina, who owns the Vortex of the Agent's Anomaly, and Phoenix,
 * whose Ultimate triggers the Agent's Abloom. Needs `windswept`.
 */
export const anomalySquad = (agent: SquadMember): SquadMember[] => [
  agent,
  { key: 'Velina', conds: { vortexContributor: characterId(agent.key) } },
  phoenix,
]

/** The Anomaly damage `agent` deals in `anomalySquad` */
export const anomalySquadHits = (
  agent: CharacterKey,
  attribute: AttributeKey
): ListedHit[] => [
  [agent, 'anomalyDmgInst'],
  [agent, `disorderDmgInst_${attribute}`],
  [agent, `vortexDmgInst_${attribute}`],
  [agent, 'ultAbloomDmg'],
]

/** What ignoring `ignored` of the enemy's RES gains on a hit */
export const resGain = (ignored: number, enemyRes = 0) =>
  (1 - enemyRes + ignored) / (1 - enemyRes)

/**
 * What ignoring `ignored` of the enemy's DEF gains on a Lv60 member's hit.
 * `squadCalculator` sets the enemy's DEF to 953.
 * Members with PEN or PEN Ratio aren't covered.
 */
export function defGain(ignored: number) {
  const levelFactor = 794
  const def = 953
  return (def + levelFactor) / (def * (1 - ignored) + levelFactor)
}

/** Lv60 phase 1 W-Engine entries for `SquadMember.stats` */
export const wengine = (key: WengineKey) =>
  wengineTagMapNodeEntries({ key, level: 60, modification: 5, phase: 1 })

/** The Base ATK and Advanced Stat of a Lv60 W-Engine, without its effect */
export function wengineStatsOnly(key: WengineKey): TagMapNodeEntries {
  const { base_statkey, second_statkey, second_statvalue } = getWengineStat(key)
  return [
    ownBuff.base[base_statkey].add(getWengineBaseStat(key, 60, 5)),
    ownBuff.initial[second_statkey].add(second_statvalue * 2.5),
  ]
}

/** Every damage target `member` lists */
function damageTargets(calc: Calculator, member: CharacterKey) {
  return calc
    .withTag({ src: member, dst: member })
    .listFormulas(own.listing.formulas)
    .filter(({ tag }) => isHitDmgQ(tag.q) || isAnomalyDamage(tag))
}

/** Attribute Anomaly, Disorder, Vortex, Abloom and Luminize */
const isAnomalyDamage = ({ q, damageType1 }: Tag) =>
  q === 'anomalyDmg' || (q === 'derivedDmg' && damageType1 === 'anomaly')

/** A buff as the sheets list it for `member`, 0 if unlisted */
function listedBuff(calc: Calculator, member: CharacterKey, name: string) {
  const view = calc.withTag({ src: member, dst: member })
  const buff = view
    .listFormulas(own.listing.buffs)
    .find(({ tag }) => tag.name === name)
  return buff ? view.compute(buff).val : 0
}

function readHit(calc: Calculator, [member, name]: ListedHit) {
  const target = damageTargets(calc, member).find(
    ({ tag }) => tag.name === name
  )
  if (!target) throw new Error(`${member} doesn't list ${name}`)
  const view = calc.withTag({ src: member, dst: member })
  return { tag: target.tag, value: view.compute(target).val }
}

/** The value Optimize gives the same target after it is saved and loaded */
function savedValue(calc: Calculator, [member]: ListedHit, tag: Tag) {
  const ref = { sheet: tag.sheet, name: tag.name, dim: tag.q }
  const saved = validateFormulaRef(JSON.parse(JSON.stringify(ref)))
  expect(saved).toEqual(ref)
  const [target] = detach(
    [read({ ...toTag(saved)!, src: member, dst: member })],
    calc,
    () => undefined
  )
  return calc.compute(target).val
}

function compare({ squad, extra }: IgnoreSource) {
  const [off, on] = [false, true].map((active) =>
    squadCalculator(squad(active), extra?.(active), 'nonCrit')
  )
  return { off, on, members: squad(true).map(({ key }) => key) }
}

function expectGains(
  { off, on }: ReturnType<typeof compare>,
  hits: readonly HitGain[]
) {
  for (const [member, name, gain] of hits) {
    const label = `${member} ${name}`
    const before = readHit(off, [member, name])
    const after = readHit(on, [member, name])
    expect(before.value, label).toBeGreaterThan(0)
    expect(after.value / before.value, label).toBeCloseTo(gain, 8)
    expect(
      savedValue(on, [member, name], after.tag) / after.value,
      `saved ${label}`
    ).toBeCloseTo(1, 8)
  }
}

function testListing(row: IgnoreSource) {
  const [member, name, value] = row.listed
  it('is listed with its value while it is active', () => {
    const { off, on } = compare(row)
    expect(listedBuff(on, member, name)).toBeCloseTo(value, 8)
    expect(listedBuff(off, member, name)).toBe(0)
  })
}

/** Ignores that cover direct hits only */
export function testDirectIgnores(rows: readonly DirectIgnoreRow[]) {
  describe.each(rows)('$source', (row) => {
    const calcs = compare(row)
    testListing(row)
    it('raises the direct hits it covers', () => {
      expect(row.direct.some(([, , gain]) => gain > 1)).toBe(true)
      expectGains(calcs, row.direct)
    })
    it('leaves Anomaly damage unchanged', () => {
      expectGains(
        calcs,
        row.anomaly.map((hit) => [...hit, 1] as const)
      )
      // Any other Anomaly damage the squad lists
      const { off, on, members } = calcs
      for (const member of members)
        for (const target of damageTargets(on, member)) {
          if (!isAnomalyDamage(target.tag)) continue
          const [before, after] = [off, on].map(
            (calc) =>
              calc.withTag({ src: member, dst: member }).compute(target).val
          )
          expect(after, `${member} ${target.tag.name}`).toBeCloseTo(before, 6)
        }
    })
  })
}

/** Ignores that cover Anomaly damage too */
export function testSharedIgnores(rows: readonly SharedIgnoreRow[]) {
  describe.each(rows)('$source', (row) => {
    testListing(row)
    it('raises the Anomaly damage it covers', () => {
      expect(row.anomaly.some(([, , gain]) => gain > 1)).toBe(true)
      expectGains(compare(row), [...row.direct, ...row.anomaly])
    })
  })
}
