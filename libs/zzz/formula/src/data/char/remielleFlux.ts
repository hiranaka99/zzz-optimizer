import { dynTag, type NumNode } from '@genshin-optimizer/pando/engine'
import {
  type DmgTag,
  type FormulaArg,
  listedUnderFixedTags,
  nextMember,
  own,
  type TagMapNodeEntries,
} from '../util'

// CNPRODWin3.4.0, ElementIconText_Lumen and the six ChangeElement effects:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/TextMap/TextMap_ENTemplateTb.json#L123010
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/TextMap/TextMap_ENTemplateTb.json#L80951-L80962
// Last-to-first example, DMG Bonus, RES and unchanged character identity:
// https://zzz.gachabase.net/guides/1/covenant-of-dayat-remielle-dan-guide
// With no teammate, nextMember points back at Remielle. That gives Lumiflux,
// which takes no other attribute's DMG Bonus or enemy RES. Neither had an
// effect on the captured solo direct hits:
// https://github.com/hiranaka99/zzz-optimizer/issues/263#issuecomment-7891927539
// Nor did enemy weaknesses on the captured solo Special Voidflares:
// https://github.com/hiranaka99/zzz-optimizer/issues/263#issuecomment-7892306503
// Explicit dst also resolves the next member in source-only solver reads.
export const remielleFluxAttribute = nextMember.char.attribute.withTag({
  dst: 'Remielle',
})

export function remielleDirectDmg(
  name: string,
  { attribute: _attribute, ...hit }: DmgTag,
  base: NumNode,
  { cond = 'infer' }: FormulaArg = {},
  ...extra: TagMapNodeEntries
) {
  return listedUnderFixedTags(
    name,
    hit,
    'standardDmg',
    base,
    dynTag(own.formula.standardDmg, { attribute: remielleFluxAttribute }),
    cond,
    extra
  )
}
