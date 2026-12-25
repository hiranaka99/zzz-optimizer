import { indexFormulas, usedNames } from '@genshin-optimizer/game-opt/engine'
import type {
  AnyNode,
  ReRead,
  TagMapEntries,
} from '@genshin-optimizer/pando/engine'
import {
  compileTagMapValues,
  constant,
  TagMapSubset,
} from '@genshin-optimizer/pando/engine'
import {
  type BangbooKey,
  type CharacterKey,
  isDiscSetKey,
  isWengineKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { Calculator } from './calculator'
import { compileKeys } from './data/compile'
import { compiledSheets, loadFormulaSheets } from './data/runtime'

import type { Tag } from './data/util'
import {
  type CandidateWengines,
  candidateEquipmentEntries,
  withMember,
} from './util'

export { bangbooReach, type MissingAgents } from './bangbooReach'
export { Calculator } from './calculator'
export * from './conditionalUtil'
export { moveCombinedAbloomTarget } from './data/char/abloomSource'
export { ariaAbloomSelection } from './data/char/ariaAbloom'
export {
  legacyVoidflareDmg,
  ordinarySlots,
  ordinarySourceId,
} from './data/char/ordinaryLuminize'
export { hitPartIndex } from './data/char/partDmg'
export { remielleFluxAttribute } from './data/char/remielleFlux'
export * from './data/char/remielleSpecialSources'
export * from './data/char/remielleVoidflares'
export { flavorMatchAttribute } from './data/char/yuzuhaFlavorMatch'
export {
  anomalySources,
  anomalySources as voidflareSources,
  type ConsumedAnomaly,
  defaultEnemyAnomaly,
  squadEnemyAnomaly,
  squadWindswept,
} from './data/common/anomaly'
export {
  anomalyBuilders,
  enemyAnomalyBuilderKey,
} from './data/common/anomalyBuilder'
export {
  vortexChoices,
  vortexSelection,
  windContributorId,
} from './data/common/vortexAttribution'
export { squadWindsweptDuration } from './data/common/vortexTiming'
export {
  loadedSheetEntries,
  loadFormulaSheets,
  resetFormulaSheets,
} from './data/runtime'
export * from './data/util'
export { effectiveConditionals } from './effectiveConditionals'
export * from './formulaCatalogBuild'
export * from './formulaMeta'
export * from './formulaRef'
export * from './hit'
export { formulaCatalog } from './meta/formulaCatalog'
export { recommendedTarget } from './recommendedTarget'
export {
  registeredBuffEntryType,
  registeredBuffName,
} from './registeredBuff'
export { sheetLoader, teamSheetLoader } from './sheetLoader'
export * from './util'

// Tagged views share the same nodes. Keep their original dynamic inputs so a
// search can add candidate formulas without changing the displayed team.
const teams = new WeakMap<
  Calculator['nodes'],
  {
    extras: TagMapEntries<AnyNode | ReRead>
    search?: {
      src: CharacterKey
      compiled: ReturnType<typeof compiledSheets>
      calc: Calculator
    }
  }
>()

export async function calculatorForWengines(
  calc: Calculator,
  keys: readonly WengineKey[]
) {
  const team = teams.get(calc.nodes)
  if (!team) throw new Error('Expected a ZZZ team calculator')
  await loadFormulaSheets([], keys)
  // Untagged team calculators default to the first squad member.
  let { src } = calc.cache.tag as Tag
  if (!src) {
    const first = team.extras.find(({ tag }) => tag['et'] === 'member0')?.value
    if (first?.op === 'reread') src = (first.tag as Tag).src
  }
  return src
    ? calculatorForCandidates(calc, src)
    : zzzCalculatorWithEntries(team.extras).withTag(calc.cache.tag)
}

/** The same squad without the effect of its Bangboo */
export function calculatorWithoutBangboo(calc: Calculator, key: BangbooKey) {
  const team = teams.get(calc.nodes)
  if (!team) throw new Error('Expected a ZZZ team calculator')
  return zzzCalculatorWithEntries(
    // Leaves out only the entry that adds its sheet to the squad's stats.
    team.extras.filter(
      ({ value }) => value.op !== 'reread' || value.tag['sheet'] !== key
    )
  ).withTag(calc.cache.tag)
}

/** Use the already loaded candidate sheets, including on synchronous searches.
 * The unscoped view is shared by previews and identifies the catalog snapshot.
 * On a detached-formula cache miss, bind only the candidate equipment. */
export function calculatorForCandidates(
  calc: Calculator,
  src: CharacterKey,
  scope?: CandidateWengines
) {
  const team = teams.get(calc.nodes)
  if (!team) return calc
  const compiled = compiledSheets()
  if (scope || team.search?.compiled !== compiled || team.search.src !== src) {
    // Replace only this member's equipment. The equipped engine can be
    // absent from the candidates. Keep conditionals and teammates intact.
    const extras: typeof team.extras = []
    for (const entry of team.extras) {
      const { tag, value } = entry
      if (
        scope &&
        tag['src'] === src &&
        tag['et'] === 'own' &&
        (tag['qt'] === 'wengine' ||
          (tag['q'] === 'count' && isWengineKey(tag['sheet'])))
      )
        continue
      if (
        tag['src'] === src &&
        tag['sheet'] === 'agg' &&
        value.op === 'reread'
      ) {
        const sheet = value.tag['sheet']
        if (
          sheet === 'wengine' ||
          sheet === 'disc' ||
          isWengineKey(sheet) ||
          isDiscSetKey(sheet)
        )
          continue
        // Search reads the full disc sheet. Feed its dynamic stats through
        // that sheet to keep the original summation order before set bonuses.
        if (sheet === 'dyn') {
          extras.push({ tag: { ...tag, sheet: 'disc' }, value })
          continue
        }
      }
      extras.push(entry)
    }
    extras.push(...withMember(src, ...candidateEquipmentEntries(scope)))
    const search = zzzCalculatorWithEntries(extras)
    if (scope) return search.withTag(calc.cache.tag)
    team.search = { src, compiled, calc: search }
    teams.set(team.search.calc.nodes, team)
  }
  return team.search.calc.withTag(calc.cache.tag)
}

export function zzzCalculatorWithValues(extras: TagMapEntries<number>) {
  return zzzCalculatorWithEntries(
    extras.map(({ tag, value }) => ({ tag, value: constant(value) }))
  )
}
export function zzzCalculatorWithEntries(
  extras: TagMapEntries<AnyNode | ReRead>
) {
  const compiled = compiledSheets()
  const { keys, values } = compiled
  const index = indexFormulas(keys, extras, values)
  const calc = new Calculator(keys, index)
  teams.set(calc.nodes, { extras })
  return calc
}

/**
 * Create a Tag Map that allows looking up a value using a tag
 */
export function createTagMap<V>(values: Array<{ tag: Tag; value: V }>) {
  // Sheets load on demand, so an entry can name a formula that no loaded sheet
  // declares. An unregistered name would be filed as if the tag had none.
  for (const { tag } of values) if (tag.name) usedNames.add(tag.name)
  const keys = compileKeys(compiledSheets().keys)
  return new TagMapSubset(keys, compileTagMapValues(keys, values))
}
