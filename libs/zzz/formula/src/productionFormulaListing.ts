import { allAttributeAnomalyKeys } from '@genshin-optimizer/zzz/consts'

/** Named inst formulas exposed outside dev-only ability listings. */
export const productionFormulaNames = [
  'standardDmgInst',
  'sheerDmgInst',
  'anomalyDmgInst',
  'abloomDmgInst',
  'anomalyBuildupInst',
  'dazeInst',
  ...allAttributeAnomalyKeys.map((k) => `disorderDmgInst_${k}`),
  'disorderDmgInst_frost',
  ...allAttributeAnomalyKeys.map((k) => `vortexDmgInst_${k}`),
  'vortexDmgInst_frost',
  // Character DMG that no generic inst covers, with its inputs on the optimize page
  'core_emberburst',
  // Robin's Harmonic Shields. Names are unique to her, so other agents'
  // shields (e.g. `core_shield`) stay dev-only.
  'allVoices_shield',
  'songsInHarmony_shield',
  'seismicChorus_shield',
  'starglow_shield',
  'core_maxShield',
  // Robin's Seismic Chorus: its HP-based flat DMG is a hit-only buff that
  // `standardDmgInst` doesn't have
  'EXSpecialAttackSeismicChorus_0',
  // Kafka's Lightning Surge and Polarity Disorder: shares of her Disorder plus
  // a hit-only Anomaly Proficiency part that no generic inst has
  'core_lightningSurge_dmg',
  'basic_lightningSurge_dmg',
  'exSpecial_lightningSurge_dmg',
  'm4_lightningSurge_dmg',
  'basic_polarityDisorder_dmg',
  'ult_polarityDisorder_dmg',
  // Vivian's Plunge (M4 always-CRIT) and Featherbloom (Potential Anomaly
  // Buildup Rate): hit-only buffs that `standardDmgInst` and
  // `anomalyBuildupInst` don't have. Twirl has none, so it stays dev-only.
  'EXSpecialAttackFlutteringFrockPlunge_0',
  'BasicAttackFeatherbloom_0',
] as const

export type ProductionFormulaName = (typeof productionFormulaNames)[number]

export function isProductionFormulaName(
  name: string | null | undefined
): name is ProductionFormulaName {
  return !!name && (productionFormulaNames as readonly string[]).includes(name)
}

/** Matches `Calculator.listFormulas` filtering for non-dev builds. */
export function isProductionFormulaListing(tag: {
  qt?: string | null
  name?: string | null
}): boolean {
  return tag.qt !== 'formula' || isProductionFormulaName(tag.name)
}
