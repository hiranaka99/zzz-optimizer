import * as AstralVoice from '@genshin-optimizer/zzz/formula/meta/disc/AstralVoice'
import { fieldForBuff, trans } from '../../util'
import { discSheet } from '../components/discSheet'

const key = 'AstralVoice'
const [, ch] = trans('disc', key)
const cond = AstralVoice.conditionals
const buff = AstralVoice.buffs

export default discSheet(key, {
  4: [
    {
      type: 'conditional',
      conditional: {
        label: ch('set4_cond'),
        metadata: cond.astral,
        fields: [fieldForBuff(buff.set4_team_dmg_)],
      },
    },
  ],
})
