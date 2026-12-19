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
import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { Calculator } from './calculator'
import { compiledSheets, loadFormulaSheets } from './data/runtime'

import type { Tag } from './data/util'

export { Calculator } from './calculator'
export * from './conditionalUtil'
export { ariaAbloomSelection } from './data/char/ariaAbloom'
export {
  legacyVoidflareDmg,
  ordinarySlots,
  ordinarySourceId,
} from './data/char/ordinaryLuminize'
export { remielleFluxAttribute } from './data/char/remielleFlux'
export * from './data/char/remielleSpecialSources'
export * from './data/char/remielleVoidflares'
export {
  anomalySources,
  anomalySources as voidflareSources,
  missingPromeiaConversion,
  squadWindswept,
} from './data/common/anomaly'
export {
  vortexChoices,
  vortexSelection,
  windContributorId,
} from './data/common/vortexAttribution'
export { squadWindsweptDuration } from './data/common/vortexTiming'
export { loadFormulaSheets } from './data/runtime'
export * from './data/util'
export * from './formulaCatalogBuild'
export * from './formulaMeta'
export * from './formulaRef'
export * from './hit'
export * from './meta'
export { formulaCatalog } from './meta/formulaCatalog'
export { sheetLoader, teamSheetLoader } from './sheetLoader'
export * from './util'

// Tagged views share the same nodes. Keep their original dynamic inputs so a
// search can add candidate formulas without changing the displayed team.
const teams = new WeakMap<
  Calculator['nodes'],
  {
    extras: TagMapEntries<AnyNode | ReRead>
    compiled: ReturnType<typeof compiledSheets>
    latest: Calculator
  }
>()

export async function calculatorForWengines(
  calc: Calculator,
  keys: readonly WengineKey[]
) {
  const team = teams.get(calc.nodes)
  if (!team) throw new Error('Expected a ZZZ team calculator')
  await loadFormulaSheets([], keys)
  if (team.compiled !== compiledSheets()) {
    team.latest = zzzCalculatorWithEntries(team.extras)
    team.compiled = compiledSheets()
  }
  return team.latest.withTag(calc.cache.tag)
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
  const extraEntries = compileTagMapValues(keys, extras)
  const calc = new Calculator(keys, values, extraEntries)
  teams.set(calc.nodes, { extras, compiled, latest: calc })
  return calc
}

/**
 * Create a Tag Map that allows looking up a value using a tag
 */
export function createTagMap<V>(values: Array<{ tag: Tag; value: V }>) {
  const { keys } = compiledSheets()
  return new TagMapSubset(keys, compileTagMapValues(keys, values))
}
