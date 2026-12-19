import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Sunna } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Sunna'
const [, ch] = trans('char', key)
const buffField = buffFieldFor(key, Sunna.buffs)

const sheet = createBaseSheet(key, {
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('angelicChordination', {
          duration: mappedStats.char[key].core.duration,
        }),
        metadata: Sunna.conditionals.angelicChordination,
        fields: [buffField('core_atk')],
      },
    },
  ],
})

export default sheet
