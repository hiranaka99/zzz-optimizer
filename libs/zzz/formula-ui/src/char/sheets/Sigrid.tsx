import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Sigrid } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'Sigrid'
const [chg, ch] = trans('char', key)
const buff = Sigrid.buffs

const sheet = createBaseSheet(key, {
  m2: [
    // The opening line of Sky Knight lists the Unbridled Spear hits.
    { type: 'text', text: chg('core.desc.0.0') },
    {
      type: 'fields',
      fields: [{ title: ch('m2_pen_'), fieldRef: buff.m2_pen_.tag }],
    },
  ],
})

export default sheet
