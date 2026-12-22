import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Promeia from '@genshin-optimizer/zzz/formula/meta/char/Promeia'
import dm from '@genshin-optimizer/zzz/stats/char/Promeia'
import { buffFieldFor, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Promeia'
const buffField = buffFieldFor(key, Promeia.buffs)

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [buffField('core_anomProf'), buffField('core_abloom_buff_')],
    },
  ],
  m2: [{ type: 'fields', fields: [buffField('m2_anomProf')] }],
})

export default sheet
