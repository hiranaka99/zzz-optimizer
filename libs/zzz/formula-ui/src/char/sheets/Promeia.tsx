import type { Document } from '@genshin-optimizer/game-opt/sheet-ui'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as Promeia from '@genshin-optimizer/zzz/formula/meta/char/Promeia'
import dm from '@genshin-optimizer/zzz/stats/char/Promeia'
import { trans } from '../../util'
import { buffFieldFor, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Promeia'
const [, ch] = trans('char', key)
const cond = Promeia.conditionals
const buffField = buffFieldFor(key, Promeia.buffs)

/** The one Presumption of Guilt setting, shown in each section it affects */
const presumptionOfGuilt = (
  buff: Parameters<typeof buffField>[0]
): Document => ({
  type: 'conditional',
  conditional: {
    label: ch('presumptionOfGuilt', { duration: dm.ability.guilt_duration }),
    metadata: cond.presumptionOfGuilt,
    fields: [buffField(buff)],
  },
})

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [buffField('core_anomProf'), buffField('core_abloom_buff_')],
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('exSpecialUsed', {
          duration: dm.ability.anomBuildup_duration,
        }),
        metadata: cond.exSpecialUsed,
        fields: [buffField('ability_ice_anomBuildup_')],
      },
    },
    presumptionOfGuilt('ability_abloom_defIgn_'),
  ],
  m1: [presumptionOfGuilt('m1_abloom_defIgn_')],
  m2: [{ type: 'fields', fields: [buffField('m2_anomProf')] }],
  m6: [{ type: 'fields', fields: [buffField('m6_resIgn_')] }],
})

export default sheet
