import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  allBoolConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
  registerBuff,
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
  // Handle 2-set effects
  entriesForDisc(key),

  // Conditional buffs
  registerBuff(
    'set4_anomProf',
    ownBuff.combat.anomProf.add(cmpGE(discCount, 4, triggersAbloom.ifOn(48))),
    showCond4Set
  ),
  // Listed once, and applied per damage type
  registerBuff(
    'set4_anomaly_disorder_buff_',
    ownBuff.combat.buff_.add(anomaly_disorder_buff_),
    showCond4Set,
    undefined,
    false
  ),
  namedEntries(
    'set4_anomaly_disorder_buff_',
    ...(['anomaly', 'disorder'] as const).map((type) =>
      ownBuff.combat.buff_.addWithDmgType(type, anomaly_disorder_buff_)
    )
  )
)
export default sheet
