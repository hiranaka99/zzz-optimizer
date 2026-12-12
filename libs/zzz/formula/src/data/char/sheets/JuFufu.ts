import {
  cmpGE,
  max,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  customDmg,
  enemyDebuff,
  member0,
  member1,
  member2,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'JuFufu'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

const { tigers_roar, tigers_roar_hit, chain_hit } = allBoolConditionals(key)

const attackOrRuptureCount = sum(
  team.common.count.withSpecialty('attack'),
  team.common.count.withSpecialty('rupture')
)
// The optimizer stores Stun on the agent being optimized. Check it here too,
// since Veil Vulnerability reads the multiplier even outside Stun.
const enemyStunned = max(
  ...[member0, member1, member2].map(
    (member) =>
      member.withTag({ sheet: 'enemy', qt: 'cond', q: 'isStunned', dst: key })
        .max
  )
)

const potential_basic_hu_wei_dazeInc_ = ownBuff.combat.dazeInc_.add(
  percent(subscript(char.potential, dm.potential.basic_hu_wei_dazeInc_))
)
const potential_dash_hu_wei_dazeInc_ = ownBuff.combat.dazeInc_.add(
  percent(subscript(char.potential, dm.potential.dash_hu_wei_dazeInc_))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Basic Attack 1-2 hits are physical
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackTigerSevenFormsFlamingClaw',
      0,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackTigerSevenFormsFlamingClaw',
      1,
      { damageType1: 'basic' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'basic',
      'BasicAttackHuWei',
      0,
      { ...baseTag, damageType1: 'basic' },
      'atk',
      undefined,
      potential_basic_hu_wei_dazeInc_
    ),
    // Dash attack Tiger Seven Forms Tiger Charge is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackTigerSevenFormsTigerCharge',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    // Dash Attack Tiger Seven Forms Mountain King's Game is physical
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackTigerSevenFormsMountainKingsGame',
      0,
      { damageType1: 'dash' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DashAttackTigerSevenFormsMountainKingsGameHuWei',
      0,
      { ...baseTag, damageType1: 'dash' },
      'atk',
      undefined,
      potential_dash_hu_wei_dazeInc_
    ),
    // Chain Attack Suppressing Tiger Cauldron is an aftershock
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'ChainAttackSuppressingTigerCauldron',
      0,
      { ...baseTag, damageType1: 'chain', damageType2: 'aftershock' },
      'atk'
    )
  ),

  ...customDmg(
    'm6_dmg',
    { damageType1: 'chain' },
    cmpGE(char.mindscape, 6, statScaledBaseDmg(own.final.atk, dm.m6.dmg))
  ),

  // Buffs
  registerBuff(
    'core_enhanced_impact',
    ownBuff.combat.impact.add(
      cmpGE(
        char.potential,
        1,
        min(
          dm.core.max_extra_impact,
          prod(
            max(0, sum(own.initial.atk, -dm.core.impact_atk_threshold)),
            dm.core.impact_per_step / dm.core.impact_atk_step
          )
        )
      )
    )
  ),
  registerBuff(
    'core_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      tigers_roar.ifOn(
        sum(
          percent(subscript(char.core, dm.core.crit_dmg_)),
          min(
            percent(dm.core.max_crit_dmg_),
            prod(
              max(0, sum(own.initial.atk, -dm.core.atk_threshold)),
              percent(dm.core.additional_crit_dmg_),
              1 / dm.core.atk_step
            )
          )
        )
      )
    )
  ),
  registerBuff(
    'core_chain_dmg_',
    teamBuff.combat.dmg_.addWithDmgType(
      'chain',
      tigers_roar.ifOn(percent(subscript(char.core, dm.core.chain_dmg_)))
    )
  ),
  registerBuff(
    'core_ult_dmg_',
    teamBuff.combat.dmg_.addWithDmgType(
      'ult',
      tigers_roar.ifOn(percent(subscript(char.core, dm.core.ult_dmg_)))
    )
  ),
  registerBuff(
    'core_impact',
    ownBuff.combat.impact.add(
      tigers_roar.ifOn(subscript(char.core, dm.core.impact))
    )
  ),
  registerBuff(
    'ability_stun_',
    enemyDebuff.common.stun_.add(
      cmpGE(
        min(char.potential, attackOrRuptureCount, enemyStunned),
        1,
        tigers_roar_hit.ifOn(percent(dm.ability.stun_))
      )
    )
  ),
  registerBuff(
    'm1_crit_',
    ownBuff.combat.crit_.add(cmpGE(char.mindscape, 1, percent(dm.m1.crit_)))
  ),
  registerBuff(
    'm1_stun_',
    enemyDebuff.common.stun_.add(
      cmpGE(char.mindscape, 1, chain_hit.ifOn(percent(dm.m1.stun_)))
    )
  ),
  registerBuff(
    'm2_crit_dmg_',
    teamBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 2, tigers_roar.ifOn(percent(dm.m2.crit_dmg_)))
    )
  ),
  registerBuff(
    'm4_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 4, tigers_roar.ifOn(percent(dm.m4.crit_dmg_)))
    )
  ),
  registerBuff(
    'm6_chain_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'chain',
      cmpGE(char.mindscape, 6, percent(dm.m6.chain_dmg_))
    )
  ),
  // Awakening multiplies final DMG separately from Core and M6 DMG bonuses.
  registerBuff(
    'potential_chain_final_dmg_',
    teamBuff.combat.buff_.addWithDmgType(
      'chain',
      tigers_roar.ifOn(
        percent(subscript(char.potential, dm.potential.chain_final_dmg_))
      )
    )
  ),
  registerBuff(
    'potential_ult_final_dmg_',
    teamBuff.combat.buff_.addWithDmgType(
      'ult',
      tigers_roar.ifOn(
        percent(subscript(char.potential, dm.potential.ult_final_dmg_))
      )
    )
  ),
  // List these bonuses on the sheet. Only the matching hits above apply them.
  registerBuff(
    'potential_basic_hu_wei_dazeInc_',
    potential_basic_hu_wei_dazeInc_,
    undefined,
    undefined,
    false
  ),
  registerBuff(
    'potential_dash_hu_wei_dazeInc_',
    potential_dash_hu_wei_dazeInc_,
    undefined,
    undefined,
    false
  )
)
export default sheet
