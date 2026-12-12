import {
  type CharacterKey,
  juFufuHeaderOnlyAbilities,
} from '@genshin-optimizer/zzz/consts'
import { JuFufu } from '@genshin-optimizer/zzz/formula'
import type { mappedStats } from '@genshin-optimizer/zzz/stats'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'JuFufu'
const [, ch] = trans('char', key)
const cond = JuFufu.conditionals
const buff = JuFufu.buffs
const formula = JuFufu.formulas

function effect(name: keyof typeof buff) {
  return { title: ch(name), fieldRef: buff[name].tag, showZero: true }
}

function tigersRoar(...effects: (keyof typeof buff)[]) {
  return {
    type: 'conditional' as const,
    conditional: {
      label: ch('coreCond'),
      metadata: cond.tigers_roar,
      fields: effects.map(effect),
    },
  }
}

const sheet = createBaseSheet(key, {
  headerOnlyAbilities:
    juFufuHeaderOnlyAbilities satisfies readonly (keyof typeof mappedStats.char.JuFufu.dodge)[],
  core: [
    { type: 'fields', fields: [effect('core_enhanced_impact')] },
    tigersRoar(
      'core_crit_dmg_',
      'core_chain_dmg_',
      'core_ult_dmg_',
      'core_impact'
    ),
  ],
  ability: [
    {
      type: 'conditional',
      conditional: {
        label: ch('tigersRoarHit'),
        metadata: cond.tigers_roar_hit,
        fields: [{ ...fieldForBuff(buff.ability_stun_), showZero: true }],
      },
    },
  ],
  potential: [
    tigersRoar('potential_chain_final_dmg_', 'potential_ult_final_dmg_'),
    {
      type: 'fields',
      fields: [
        effect('potential_basic_hu_wei_dazeInc_'),
        effect('potential_dash_hu_wei_dazeInc_'),
      ],
    },
  ],
  m1: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.m1_crit_)],
    },
    {
      type: 'conditional',
      conditional: {
        label: ch('chainHit'),
        metadata: cond.chain_hit,
        fields: [{ ...fieldForBuff(buff.m1_stun_), showZero: true }],
      },
    },
  ],
  m2: [tigersRoar('m2_crit_dmg_')],
  m4: [tigersRoar('m4_crit_dmg_')],
  m6: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.m6_chain_dmg_),
        { title: ch('popcornHit'), fieldRef: formula.m6_dmg.tag },
      ],
    },
  ],
})

export default sheet
