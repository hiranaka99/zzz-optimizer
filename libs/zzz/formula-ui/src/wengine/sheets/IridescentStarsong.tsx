import * as IridescentStarsong from '@genshin-optimizer/zzz/formula/meta/wengine/IridescentStarsong'
import dm from '@genshin-optimizer/zzz/stats/wengine/IridescentStarsong'
import { durationField, fieldForBuff, trans } from '../../util'
import { wengineSheet } from '../components'

const key = 'IridescentStarsong'
const [, ch] = trans('wengine', key)
const cond = IridescentStarsong.conditionals
const buff = IridescentStarsong.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_shield_)],
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('shieldGranted'),
      metadata: cond.shieldGranted,
      fields: [
        fieldForBuff(buff.cond_laceration_dmg_),
        durationField(dm.lacerationDuration),
        {
          title: ch('maxDuration'),
          fieldValue: dm.lacerationMaxDuration,
        },
      ],
    },
  },
  {
    type: 'conditional',
    conditional: {
      label: ch('aftershock'),
      metadata: cond.aftershock,
      fields: [
        fieldForBuff(buff.cond_common_dmg_),
        durationField(dm.dmgDuration),
      ],
    },
  },
])
