import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Kafka } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Kafka'
const [, ch] = trans('char', key)
const cond = Kafka.conditionals
const buff = Kafka.buffs

const sheet = createBaseSheet(key, {
  perSkillAbility: {
    special: {
      EXSpecialAttackNocturneHuntAria: [
        {
          type: 'conditional',
          conditional: {
            label: ch('no_electric_anomaly'),
            metadata: cond.no_electric_anomaly,
            fields: [fieldForBuff(buff.aria_anomBuildup_)],
          },
        },
      ],
    },
  },
  core: [
    {
      type: 'fields',
      fields: [
        fieldForBuff(buff.core_anomProf),
        fieldForBuff(buff.core_disorder_special_stun_mult_),
      ],
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [fieldForBuff(buff.ability_anomMas)],
    },
  ],
})

export default sheet
