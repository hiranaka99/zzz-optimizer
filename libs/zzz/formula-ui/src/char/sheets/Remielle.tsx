import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Remielle } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Remielle'
const [, ch] = trans('char', key)
const cond = Remielle.conditionals
const buff = Remielle.buffs

const sheet = createBaseSheet(key, {
  core: [
    {
      type: 'fields',
      fields: [
        {
          title: ch('refringeCoefficient'),
          fieldRef: buff.core_refringeCoefficient.tag,
        },
      ],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('refringed'),
        metadata: cond.refringed,
        fields: [fieldForBuff(buff.core_refringed_anomEffect_)],
      },
    },
  ],
})

export default sheet
