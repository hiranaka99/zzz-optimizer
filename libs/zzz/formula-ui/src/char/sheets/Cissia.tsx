import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Cissia from '@genshin-optimizer/zzz/formula/meta/char/Cissia'
import dm from '@genshin-optimizer/zzz/stats/char/Cissia'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Cissia'
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const [, ch] = trans('char', key)
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const cond = Cissia.conditionals
// TODO: Cleanup
// biome-ignore lint/suspicious/noTsIgnore: temp
//@ts-ignore
// biome-ignore lint/correctness/noUnusedVariables: temp
const buff = Cissia.buffs

const sheet = createBaseSheet(key, dm)

export default sheet
