import * as BloodmarrowCoffer from '@genshin-optimizer/zzz/formula/meta/wengine/BloodmarrowCoffer'
import { fieldForBuff } from '../../util'
import { wengineSheet } from '../components'

const key = 'BloodmarrowCoffer'
const buff = BloodmarrowCoffer.buffs

export default wengineSheet(key, [
  {
    type: 'fields',
    fields: [fieldForBuff(buff.passive_common_dmg_)],
  },
])
