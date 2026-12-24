import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { DiscSetKey } from '@genshin-optimizer/zzz/consts'
import {
  allBoolConditionals,
  namedEntries,
  own,
  percent,
  registerBuff,
} from '../../util'
import { entriesForDisc, registerDisc } from '../util'

const key: DiscSetKey = 'ChaosJazz'

const discCount = own.common.count.sheet(key)
const showCond4Set = cmpGE(discCount, 4, 'infer', '')

const { while_off_field } = allBoolConditionals(key)

const off_field_dmg_ = cmpGE(discCount, 4, while_off_field.ifOn(percent(0.2)))

const sheet = registerDisc(
  key,
  // Handle 2-set effects
  entriesForDisc(key),
  registerBuff(
    'set4_passive_fire_dmg_',
    own.combat.dmg_.fire.add(cmpGE(discCount, 4, percent(0.15))),
    showCond4Set
  ),
  registerBuff(
    'set4_passive_electric_dmg_',
    own.combat.dmg_.electric.add(cmpGE(discCount, 4, percent(0.15))),
    showCond4Set
  ),
  // Conditional buffs
  // The off-field bonus applies to EX Special Attacks, not regular ones
  // (HakushinData equipment/31800.json `Desc4`)
  // Listed once, and applied to each kind of hit
  registerBuff(
    'set4_off_field_exSpecial_assist_dmg_',
    own.combat.common_dmg_.add(off_field_dmg_),
    showCond4Set,
    undefined,
    false
  ),
  namedEntries(
    'set4_off_field_exSpecial_assist_dmg_',
    own.combat.dmg_.addWithDmgType('exSpecial', off_field_dmg_),
    own.combat.dmg_.addWithSkillType('assistSkill', off_field_dmg_)
  )
)
export default sheet
