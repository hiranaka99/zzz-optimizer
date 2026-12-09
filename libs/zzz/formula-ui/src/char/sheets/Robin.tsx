import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { Robin } from '@genshin-optimizer/zzz/formula'
import { trans } from '../../util'
import { createBaseSheet, fieldForBuff } from '../sheetUtil'

const key: CharacterKey = 'Robin'
const [, ch] = trans('char', key)
const cond = Robin.conditionals
const buff = Robin.buffs

const sheet = createBaseSheet(key, {
  core: [
    {
      type: 'conditional',
      conditional: {
        label: ch('rousingAria'),
        metadata: cond.rousingAria,
        fields: [fieldForBuff(buff.core_common_dmg_)],
      },
    },
  ],
  ability: [
    {
      type: 'fields',
      fields: [{ title: ch('ability_atk'), fieldRef: buff.ability_atk.tag }],
    },
  ],
  perSkillAbility: {
    special: {
      SpecialAttackAllVoicesSingWithMe: [
        {
          type: 'conditional',
          conditional: {
            label: ch('guardianAria'),
            metadata: cond.guardianAria,
            fields: [fieldForBuff(buff.guardianAria_def)],
          },
        },
        {
          type: 'conditional',
          conditional: {
            label: ch('accentBeat'),
            metadata: cond.accentBeat,
          },
        },
      ],
    },
  },
})

export default sheet
