import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as StarlightBilly from '@genshin-optimizer/zzz/formula/meta/char/StarlightBilly'
import dm from '@genshin-optimizer/zzz/stats/char/StarlightBilly'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'StarlightBilly'
const [, ch] = trans('char', key)
const cond = StarlightBilly.conditionals
const buff = StarlightBilly.buffs

const sheet = createBaseSheet(key, dm, {
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m1Cond', { duration: dm.m1.duration }),
        metadata: cond.exSpecialHit,
        fields: [fieldForBuff(buff.m1_physical_resIgn_)],
      },
    },
  ],
})

export default sheet
