import type { TagField } from '@genshin-optimizer/game-opt/sheet-ui'
import { anomalyMeta, Roxy } from '@genshin-optimizer/zzz/formula'
// Not `../util`: it reaches `buildTagFieldMaps`, which imports this file.
import { st } from '../sheetTranslate'

/**
 * Titles for the direct DMG bonuses that Windswept boosts: Windswept's own
 * and Roxy's Additional Ability. Each reaches direct Wind hits and, once
 * Contamination triggers, direct hits of that attribute (HakushinData
 * noun.json 3000010 and 3000011, character/1621.json). Their sheets show them
 * inside conditionals, which `buildTagFieldMaps` skips, so it adds these
 * instead. Every TagDisplay of the bonuses (buff listings, the Anomaly
 * section, the Optimize target picker) then uses them.
 */
export const windsweptBoostedLabels: TagField[] = [
  anomalyMeta.buffs.windswept_direct_dmg_.tag,
  Roxy.buffs.ability_direct_dmg_.tag,
].map((fieldRef) => ({ title: st('windsweptDirectDmg'), fieldRef }))
