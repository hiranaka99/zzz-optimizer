import { cmpEq, cmpGE, subscript } from '@genshin-optimizer/pando/engine'
import { allListConditionals, team } from '../util'
import { remielleFluxAttribute } from './remielleFlux'

// Any of the six attributes can trigger Flavor Match:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_MapleScar.json#L640-L710
const flavors = [
  'physical',
  'fire',
  'ice',
  'frost',
  'electric',
  'ether',
  'wind',
  'lumiflux',
] as const
const { flavorMatch } = allListConditionals('Yuzuha', [...flavors])

// Before any match, the attribute is 200, Physical:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_MapleScar_ForEnemy.json#L4-L8
// Frost is Ice (202) with a variant, and deals Ice DMG:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/DamageElementConfigTemplateTb.json#L89-L97
const matched = subscript(flavorMatch.value.withTag({ src: 'Yuzuha' }), [
  'physical',
  ...flavors.map((flavor) => (flavor === 'frost' ? 'ice' : flavor)),
])

/**
 * The attribute of the DMG and Anomaly Buildup of both Sugarburst Sparkles
 * hits.
 *
 * Remielle (1581) has her own trigger. Like the others, it copies the
 * attribute of the attack that hit, and hers have the attribute she fluxes to.
 * The Lumen flag it also sets only changes how the DMG number looks. This is
 * read from the game data and not measured in game.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_MapleScar.json#L720-L757
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_MapleScar.json#L263-L281
 * Without her nobody can trigger Lumiflux, so no attribute's bonuses apply.
 */
export const flavorMatchAttribute = cmpEq(
  matched,
  'lumiflux',
  cmpGE(team.common.count.lumiflux, 1, remielleFluxAttribute, 'lumiflux'),
  matched
)
