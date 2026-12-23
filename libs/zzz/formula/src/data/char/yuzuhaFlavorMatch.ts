import { cmpEq, cmpGE, subscript } from '@genshin-optimizer/pando/engine'
import { allListConditionals, team } from '../util'
import { remielleFluxAttribute } from './remielleFlux'

// Flavor Match copies the attribute and variant of the attack that triggers it,
// then plays a sound for each of six attributes:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_MapleScar.json#L580-L710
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
// Frost is Ice (202) with a variant, and deals Ice DMG. The other variants are
// Honed Edge (Physical), Genesis Flare (Fire) and Auric Ink (Ether), which are
// chosen as those attributes, since the sheets have no name for them:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/DamageElementConfigTemplateTb.json#L28-L157
const matched = subscript(flavorMatch.value.withTag({ src: 'Yuzuha' }), [
  'physical',
  ...flavors.map((flavor) => (flavor === 'frost' ? 'ice' : flavor)),
])

/**
 * The attribute of the DMG and Anomaly Buildup of both Sugarburst Sparkles
 * hits.
 *
 * Remielle (1581) has her own trigger. Like the others, it copies the
 * attribute of the attack that hit, and her direct hits have the attribute she
 * fluxes to. The Lumen flag it also sets only changes how the hit looks. This is
 * read from the game data and not measured in game.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_MapleScar.json#L713-L822
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yuzuha_MapleScar.json#L263-L281
 * Without her nobody can trigger Lumiflux, so no attribute's bonuses apply.
 */
export const flavorMatchAttribute = cmpEq(
  matched,
  'lumiflux',
  cmpGE(team.common.count.lumiflux, 1, remielleFluxAttribute, 'lumiflux'),
  matched
)
