import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as YeShunguang from '@genshin-optimizer/zzz/formula/meta/char/YeShunguang'
import dm from '@genshin-optimizer/zzz/stats/char/YeShunguang'
import { buffFieldFor, createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'YeShunguang'
const buff = YeShunguang.buffs
const buffField = buffFieldFor(key, buff)

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.core_crit_),
        fieldForBuff(buff.core_common_dmg_),
        fieldForBuff(buff.core_veilVulnerabilityCap_),
      ],
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m1_common_dmg_),
        fieldForBuff(buff.m1_defIgn_),
      ],
    },
  ],
  m2: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m2_exSpecial_defIgn_),
        fieldForBuff(buff.m2_ult_defIgn_),
      ],
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.core_veilVulnerabilityCap_)],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [buffField('m6_lastHit_addlMult_')],
    },
  ],
})

export default sheet
