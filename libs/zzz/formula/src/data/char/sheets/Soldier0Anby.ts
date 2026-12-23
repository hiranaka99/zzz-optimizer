import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Soldier0Anby'
import {
  allBoolConditionals,
  customDmg,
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
  dmgDazeAndAnom,
  dmgDazeAndAnomOverride,
  enhancedAttackGate,
  entriesForChar,
  getBaseTag,
  mindscapeGate,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Soldier0Anby'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { markedWithSilverStar } = allBoolConditionals(key)

const ability_on = cmpGE(
  sum(
    team.common.count.withSpecialty('stun'),
    team.common.count.withSpecialty('support')
  ),
  1,
  'infer',
  ''
)
const ability_off = cmpGE(
  sum(
    team.common.count.withSpecialty('stun'),
    team.common.count.withSpecialty('support')
  ),
  1,
  '',
  'infer'
)
// ZZZ 3.4, HakushinData c89ce79, character/1381.json:1837-1840. From Potential
// Lv. 1, Chain Attack and Ultimate count as Aftershocks. Exactly one version of
// each is listed.
const chainAndUlt_aftershock_on = cmpGE(char.potential, 1, ability_on, '')
const chainAndUlt_aftershock_off = cmpGE(
  char.potential,
  1,
  ability_off,
  'infer'
)

// Same file, 791-805 and 870-874. White Thunder is hit 0 of Azure Flash. Hit 1,
// the dash, is no Aftershock.
const special_aftershock = {
  ...baseTag,
  damageType1: 'special',
  damageType2: 'aftershock',
} as const

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackAzureFlash',
      0,
      special_aftershock,
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackThunderSmite',
      0,
      special_aftershock,
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackAzureFlashBoundary',
      0,
      special_aftershock,
      'atk',
      ...enhancedAttackGate()
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'ChainAttackLeapingThunderstrike',
      0,
      { ...baseTag, damageType1: 'chain', skillType1: 'chainSkill' },
      'atk',
      { cond: chainAndUlt_aftershock_off }
    ),
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'UltimateVoidstrike',
      0,
      {
        ...baseTag,
        damageType1: 'ult',
        skillType1: 'chainSkill',
      },
      'atk',
      { cond: chainAndUlt_aftershock_off }
    )
  ),

  // TODO: Technically causes wrong order in the meta file, probably won't matter?
  ...dmgDazeAndAnom(
    dm.chain.ChainAttackLeapingThunderstrike[0],
    'ChainAttackLeapingThunderstrike_aftershock0',
    {
      ...baseTag,
      damageType1: 'chain',
      damageType2: 'aftershock',
      skillType1: 'chainSkill',
    },
    'atk',
    'chain',
    { cond: chainAndUlt_aftershock_on }
  ),
  ...dmgDazeAndAnom(
    dm.chain.UltimateVoidstrike[0],
    'UltimateVoidstrike_aftershock0',
    {
      ...baseTag,
      damageType1: 'ult',
      damageType2: 'aftershock',
      skillType1: 'chainSkill',
    },
    'atk',
    'chain',
    { cond: chainAndUlt_aftershock_on }
  ),

  ...customDmg(
    'm6_additional_dmg',
    { ...baseTag, damageType1: 'aftershock' },
    ...mindscapeGate(6, statScaledBaseDmg(own.final.atk, dm.m6.dmg))
  ),

  // Buffs
  registerBuff(
    'core_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      markedWithSilverStar.ifOn(subscript(char.core, dm.core.common_dmg_))
    )
  ),
  registerBuff(
    'core_markedWithSilverStar_crit_dmg_',
    teamBuff.final.crit_dmg_.addWithDmgType(
      'aftershock',
      markedWithSilverStar.ifOn(
        prod(
          sum(own.initial.crit_dmg_, own.combat.crit_dmg_),
          sum(
            // Same file, 1836-1840: 5% more from Potential Lv. 1
            cmpGE(
              char.potential,
              1,
              percent(dm.core.bonus_aftershock_crit_dmg_scaling_)
            ),
            percent(subscript(char.core, dm.core.aftershock_crit_dmg_scaling_))
          )
        )
      )
    )
  ),
  registerBuff(
    'ability_crit_',
    ownBuff.combat.crit_.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('stun'),
          team.common.count.withSpecialty('support')
        ),
        1,
        dm.ability.crit_
      )
    )
  ),
  registerBuff(
    'ability_aftershock_dmg_',
    teamBuff.combat.dmg_.addWithDmgType(
      'aftershock',
      cmpGE(
        sum(
          team.common.count.withSpecialty('stun'),
          team.common.count.withSpecialty('support')
        ),
        1,
        markedWithSilverStar.ifOn(
          // The Potential replaces this bonus from Lv. 2, not from Lv. 1. Same
          // file, 1933-1946.
          cmpGE(
            char.potential,
            2,
            subscript(char.potential, dm.potential.aftershock_dmg_),
            dm.ability.aftershock_dmg_
          )
        )
      )
    )
  ),
  registerBuff(
    'm2_crit_',
    ownBuff.combat.crit_.add(cmpGE(char.mindscape, 2, dm.m2.crit_))
  ),
  // The game ignores Electric RES in `OnHitOther`, which only covers direct
  // hits (#378), and only if the target has the Silver Star mark,
  // `SilverAnby_TargetMarkShow`. SilverAnby is the internal name:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/AvatarAbility/SilverAnbyAbility/SilverAnby_Talent_03.json#L10-L26
  registerBuff(
    'm4_electric_resIgn_',
    ownBuff.combat.direct_resIgn_.electric.add(
      cmpGE(
        char.mindscape,
        4,
        markedWithSilverStar.ifOn(dm.m4.electric_resIgn_)
      )
    )
  )
)
export default sheet
