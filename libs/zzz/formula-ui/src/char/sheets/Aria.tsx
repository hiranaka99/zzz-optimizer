import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Aria } from '@genshin-optimizer/zzz/formula'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Aria'
const buff = Aria.buffs

const sheet = createBaseSheet(key, {
  core: [{ type: 'fields', fields: [fieldForBuff(buff.core_anomProf)] }],
})

export default sheet
