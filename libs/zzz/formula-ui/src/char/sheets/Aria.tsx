import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Aria } from '@genshin-optimizer/zzz/formula'
import { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Aria'
const [, ch] = trans('char', key)
const cond = Aria.conditionals
const buff = Aria.buffs

const sheet = createBaseSheet(key, {
  core: [{ type: 'fields', fields: [fieldForBuff(buff.core_anomProf)] }],
  perSkillAbility: {
    chain: {
      Ultimate100Energy: [
        {
          type: 'conditional',
          conditional: {
            label: ch('etherVeil', mappedStats.char[key].etherVeil),
            metadata: cond.etherVeil,
            fields: [fieldForBuff(buff.etherVeil_atk)],
          },
        },
      ],
    },
  },
})

export default sheet
