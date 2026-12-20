import type { TagField } from '@genshin-optimizer/game-opt/sheet-ui'
import * as anomalyMeta from '@genshin-optimizer/zzz/formula/meta/common/anomaly'
// Not `../util`: it reaches `buildTagFieldMaps`, which imports this file.
import { st } from '../sheetTranslate'

/**
 * Titles for the direct DMG bonuses that Windswept boosts: Windswept's own
 * and Roxy's Additional Ability. Each reaches direct Wind hits and, once
 * Contamination triggers, direct hits of that attribute (HakushinData
 * noun.json 3000010 and 3000011, character/1621.json). The common bonus
 * is always available. Roxy supplies her own tag when her sheet loads.
 */
export function windsweptBoostedLabel(
  fieldRef: TagField['fieldRef']
): TagField {
  return { title: st('windsweptDirectDmg'), fieldRef }
}
export const windsweptLabel = windsweptBoostedLabel(
  anomalyMeta.buffs.windswept_direct_dmg_.tag
)
