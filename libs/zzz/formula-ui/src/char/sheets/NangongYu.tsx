import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as NangongYu from '@genshin-optimizer/zzz/formula/meta/char/NangongYu'
import dm from '@genshin-optimizer/zzz/stats/char/NangongYu'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'NangongYu'
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const [, ch] = trans('char', key)
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const cond = NangongYu.conditionals
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const buff = NangongYu.buffs

const sheet = createBaseSheet(key, dm)

export default sheet
