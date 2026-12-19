import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Sunna } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Sunna'
const [, ch] = trans('char', key)
const buffField = buffFieldFor(key, Sunna.buffs)

const sheet = createBaseSheet(key, {
  perSkillAbility: {
    special: {
      EXSpecialAttackSpecialPhotographyTechnique: [
        {
          type: 'conditional',
          conditional: {
            label: ch('etherVeil', mappedStats.char[key].etherVeil),
            metadata: Sunna.conditionals.etherVeil,
            fields: [buffField('etherVeil_atk')],
          },
        },
      ],
    },
  },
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
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('otherEtherVeil'),
        metadata: Sunna.conditionals.otherEtherVeil,
        fields: [buffField('m2_atk_')],
      },
    },
  ],
})

export default sheet
