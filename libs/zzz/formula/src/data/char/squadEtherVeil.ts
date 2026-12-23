import { max } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { delusionRepriseOn } from './delusionReprise'
import { anyEtherVeilOn } from './etherVeil'
import { wellspringOn } from './wellspring'

/**
 * 1 while an Ether Veil with a toggle of its own is on in `reader`'s squad,
 * whoever activated it, else 0. Wellspring, Delusion Reprise and Cissia's
 * Cold-Blooded all have the generic zone tag `ThemeSpace`, and cover the whole
 * squad.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_01.json#L487-L492
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_02.json#L348-L353
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_04.json#L213-L218
 */
export function squadEtherVeilOn(reader: CharacterKey) {
  return max(
    wellspringOn(reader),
    delusionRepriseOn(reader),
    anyEtherVeilOn(reader, [['Cissia', 'etherVeil']])
  )
}
