import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Norma } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Norma'
const [, ch] = trans('char', key)
const cond = Norma.conditionals
const buff = Norma.buffs
const formula = Norma.formulas

function buffField(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag }
}

const sheet = createBaseSheet(key, {
  // Core Passive
  core: [
    {
      type: 'fields',
      fields: [
        buffField('core_crit_dmg_'),
        buffField('core_dazeInc_'),
        buffField('core_atk'),
      ],
    },
  ],
  // Mindscapes 1 and 6
  m1: [
    {
      type: 'conditional',
      conditional: {
        label: ch('warheadHit'),
        metadata: cond.warheadHit,
        fields: [fieldForBuff(buff.m1_resRed_)],
      },
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [
        buffField('m6_ap_dazeInc_'),
        buffField('m6_he_dmg_'),
        { title: ch('m6_dmg'), fieldRef: formula.m6_dmg.tag },
      ],
    },
  ],
})

export default sheet
