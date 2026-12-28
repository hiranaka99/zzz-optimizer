import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import * as ZhuYuan from '@genshin-optimizer/zzz/formula/meta/char/ZhuYuan'
import dm from '@genshin-optimizer/zzz/stats/char/ZhuYuan'
import { fieldForBuff, st, trans } from '../../util'
import { agentField, createBaseSheet } from '../sheetUtil'

const key: CharacterKey = 'ZhuYuan'
const [, ch] = trans('char', key)
const cond = ZhuYuan.conditionals
const buff = ZhuYuan.buffs
const formula = ZhuYuan.formulas

const sheet = createBaseSheet(key, dm, {
  core: [
    {
      type: 'fields',
      fields: [agentField(buff.core_dmg_)],
    },
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: st('uponLaunch.3', {
          val1: '$t(skills.exSpecial)',
          val2: '$t(skills.chain)',
          val3: '$t(skills.ult)',
        }),
        metadata: cond.ex_chain_ult_used,
        fields: [fieldForBuff(buff.ability_crit_)],
      },
    },
  ],
  m2: [
    {
      type: 'conditional',
      conditional: {
        label: ch('m2SuppresiveModeCond'),
        metadata: cond.suppresive_mode,
        fields: [fieldForBuff(buff.m2_dmg_red_)],
      },
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('m2BasicDashEtherCond'),
        metadata: cond.shotshells_hit,
        fields: [agentField(buff.m2_basic_dash_ether_dmg_)],
      },
    },
  ],
  m4: [
    {
      type: 'fields',
      fields: [
        agentField(buff.m4_basic_dash_ether_res_ign_, 'm4_ether_resIgn_'),
      ],
    },
  ],
  m6: [
    {
      type: 'fields',
      fields: [agentField(formula.m6_ether_afterglow)],
    },
  ],
})

export default sheet
