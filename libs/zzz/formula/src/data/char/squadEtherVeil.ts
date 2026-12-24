import type { NumNode } from '@genshin-optimizer/pando/engine'
import { max } from '@genshin-optimizer/pando/engine'
import { delusionRepriseOn } from './delusionReprise'
import { anyEtherVeilOn } from './etherVeil'
import { wellspringOn } from './wellspring'

/**
 * 1 while any Ether Veil is on in the squad, whoever activated it, else 0.
 * `other` is the reader's toggle for an Ether Veil without one of its own.
 * Wellspring, Delusion Reprise and Cissia's Cold-Blooded all have the generic
 * zone tag `ThemeSpace`, and cover the whole squad.
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_01.json#L487-L492
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_02.json#L348-L353
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_04.json#L213-L218
 */
export function squadEtherVeilOn(other: { ifOn: (value: number) => NumNode }) {
  return max(
    wellspringOn(),
    delusionRepriseOn(),
    anyEtherVeilOn([['Cissia', 'etherVeil']]),
    other.ifOn(1)
  )
}
