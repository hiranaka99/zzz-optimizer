import type { NumNode } from '@genshin-optimizer/pando/engine'
import { cmpEq } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { percent } from '../util'
import { anyEtherVeilOn } from './etherVeil'

/**
 * Agents who activate Ether Veil: Wellspring, with their toggle for it. If
 * several have it on, the first one listed is credited with the squad Max HP.
 */
const toggles = [
  ['Lucia', 'etherVeil'],
  ['Yidhari', 'etherVeil'],
  ['Zhao', 'etherVeilWellspring'],
] as const
type Source = (typeof toggles)[number][0]

/** 1 while Wellspring is on in `reader`'s squad, whoever activated it, else 0 */
export function wellspringOn(reader: CharacterKey) {
  return anyEtherVeilOn(reader, toggles)
}

/**
 * Squad Max HP from `key`'s Wellspring, 0 if another agent is already credited
 * with it. Zhao's Core Passive ATK reads her own toggle instead (#464), and
 * Lucia's Mindscapes 2 and 6 (#556) and Yidhari's Mindscape 4 (#638) any of the
 * three.
 *
 * All three agents trigger the ability Player_ThemeSpace_Type_01. It is
 * `Unique` and its Max HP modifier has `ModifierStacking: "Prolong"`, so
 * triggering it again never adds a second bonus:
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Player_ThemeSpace_Type_01.json#L15-L32
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Lucia_TryEnterEnhanceState.json#L95-L99
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Yidhari_Space.json#L459-L463
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/XiaoZhao_IcePointControl.json#L8-L17
 * The text agrees. Lucia's and Yidhari's extends the duration, Zhao's ends the
 * existing instance first:
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1451.json#L1825
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1051.json#L1232
 * https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1341.json#L1625
 */
export function wellspringHp_(
  key: Source,
  ownToggle: { ifOn: (value: NumNode | number) => NumNode },
  hp_: number
) {
  const earlier = toggles.slice(
    0,
    toggles.findIndex(([source]) => source === key)
  )
  return ownToggle.ifOn(cmpEq(anyEtherVeilOn(key, earlier), 0, percent(hp_)))
}
