import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Promeia from '@genshin-optimizer/zzz/formula/meta/char/Promeia'
import dm from '@genshin-optimizer/zzz/stats/char/Promeia'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Promeia'
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const [, ch] = trans('char', key)
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const cond = Promeia.conditionals
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const buff = Promeia.buffs

const sheet = createBaseSheet(key, dm)

export default sheet
