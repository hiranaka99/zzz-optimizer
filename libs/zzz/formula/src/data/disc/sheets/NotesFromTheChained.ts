import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  allBoolConditionals,
  own,
  ownBuff,
  percent,
  registerBuff,
  registerDmgTypeBuff,
} from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'NotesFromTheChained'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { triggersAbloom, triggersFreeze } = allBoolConditionals(key)

const anomaly_disorder_buff_ = cmpGE(
  discCount,
  4,
  triggersFreeze.ifOn(percent(0.16))
)

const sheet = registerDisc(
  key,
  entriesForDisc(key),

  registerBuff(
    'set4_anomProf',
    ownBuff.combat.anomProf.add(cmpGE(discCount, 4, triggersAbloom.ifOn(48))),
    showCond4Set
  ),
  registerDmgTypeBuff(
    'set4_anomaly_disorder_buff_',
    ownBuff.combat.buff_,
    ['anomaly', 'disorder'],
    anomaly_disorder_buff_,
    { cond: showCond4Set }
  )
)
export default sheet
