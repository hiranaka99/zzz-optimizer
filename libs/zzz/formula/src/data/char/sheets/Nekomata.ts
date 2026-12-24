import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpGE,
  max,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Nekomata'
import { isStunned } from '../../common/enemy'
import {
  allBoolConditionals,
  allNumConditionals,
  customDmg,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  team,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  enhancedAttackGate,
  entriesForChar,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Nekomata'

const { char } = own

const {
  dodgeCounter_quickAssist_hit,
  pawpad_ambush,
  from_behind,
  one_enemy_onField,
} = allBoolConditionals(key)
// From Potential Lv. 1, uses of Dodge: Disappearing Tail count as well
const { assaults_inflicted } = allNumConditionals(
  key,
  true,
  0,
  dm.ability.stacks
)
const { exSpecials_used } = allNumConditionals(key, true, 0, dm.m4.stacks)
const { chain_ult_used } = allNumConditionals(key, true, 0, dm.m6.stacks)

const enhancedKit = (value: NumNode) => cmpGE(char.potential, 1, value)

// "While Pawpad Ambush is active, all of Nekomata's attacks count as hitting
// from behind" (HakushinData c89ce79, character/1021.json). Only the enhanced
// kit has that state, which sets the `Actor_Backstab` that Mindscape 1 checks:
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/_unsorted/Tsubaki_UniqueSkill_Awaken.json#L637-L643
// Mindscape 1 also sets it on every hit against a Stunned enemy, at any
// Potential level:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1021.json#L1647
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/TsubakiAbility/Tsubaki_Talent_01.json#L23-L37
const hitsFromBehind = max(
  from_behind.ifOn(1),
  isStunned.ifOn(1),
  enhancedKit(pawpad_ambush.ifOn(1))
)

// Support squad members only count from Potential Lv. 1:
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1021.json#L1551
// https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1021.json#L1628
const ability_check = (a: number | NumNode) =>
  cmpGE(
    sum(
      enhancedKit(team.common.count.withSpecialty('support')),
      team.common.count.physical,
      team.common.count.withFaction('CunningHares')
    ),
    3,
    a
  )

const ability_dmg_ = ability_check(
  prod(assaults_inflicted, percent(dm.ability.dmg_))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Both inputs share 1021019 from Potential Lv. 1 (3.4 HakushinData
    // c89ce79, character/1021.json:642–645, 763–818, 1723–1733).
    dmgDazeAndAnomOverride(
      dm,
      'dodge',
      'DodgeCounterFluffyPiercingClaw',
      0,
      { attribute: 'physical', damageType1: 'dodgeCounter' },
      'atk',
      ...enhancedAttackGate()
    )
  ),
  // Super Mean Pawprint, at most once per second in Pawpad Ambush. 30% of
  // in-combat ATK (`Atk_Battle`):
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1021.json#L1627
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Tsubaki_UniqueSkill_Awaken.json#L644-L692
  // Not confirmed in game (#466): its skill type, Daze and Anomaly Buildup. The
  // data gives none, so they are left out.
  ...customDmg(
    'super_mean_pawprint_dmg',
    { attribute: 'physical' },
    statScaledBaseDmg(own.final.atk, dm.core.pawprint_dmg),
    ...enhancedAttackGate()
  ),

  // Buffs
  registerBuff(
    'core_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      dodgeCounter_quickAssist_hit.ifOn(
        percent(subscript(char.core, dm.core.common_dmg_))
      )
    )
  ),
  registerBuff(
    'ability_exSpecial_dmg_',
    ownBuff.combat.dmg_.addWithDmgType('exSpecial', ability_dmg_)
  ),
  // The base ability only buffs `ExSp` hits, the enhanced one `Counter` or
  // `ExSp`, with the same +35% and 2 stacks:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1021.json#L1551
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/JsonBytes/NewAbility/AvatarAbility/TsubakiAbility/Tsubaki_MathSkill.json#L125-L140
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Tsubaki_MathSkill_Awaken.json#L84-L110
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L1562-L1566
  registerBuff(
    'ability_dodgeCounter_dmg_',
    ownBuff.combat.dmg_.addWithDmgType(
      'dodgeCounter',
      enhancedKit(ability_dmg_)
    )
  ),
  // Potential Awakening: Nightborne Instinct, 0 below Potential Lv. 2:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1021.json#L1723-L1782
  // The Pawpad Ambush state holds the CRIT DMG, at 20% to 60% in game:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Tsubaki_UniqueSkill_Awaken.json#L781-L783
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/FileCfg/AbilityConfigTemplateTb.json#L1467-L1545
  registerBuff(
    'potential_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      pawpad_ambush.ifOn(
        percent(subscript(char.potential, dm.potential.crit_dmg_))
      )
    )
  ),
  // The game ignores Physical RES in `OnHitOther`, which only covers direct
  // hits (#378). Tsubaki is Nekomata's internal name:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/JsonBytes/NewAbility/AvatarAbility/TsubakiAbility/Tsubaki_Talent_01.json#L10-L22
  registerBuff(
    'm1_physical_resIgn_',
    ownBuff.combat.direct_resIgn_.physical.add(
      cmpGE(
        char.mindscape,
        1,
        cmpGE(hitsFromBehind, 1, percent(dm.m1.physical_resIgn_))
      )
    )
  ),
  // Energy Generation Rate, not Energy Regen. ZZZ 3.4:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1021.json#L1653
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/eb8d56d0fb7ad00a3b4cfc3fbf8dd95fcc2c6f8e/Data/JsonBytes/NewAbility/AvatarAbility/TsubakiAbility/Tsubaki_Talent_02.json#L109
  registerBuff(
    'm2_enerGenRate_',
    ownBuff.combat.enerGenRate_.add(
      cmpGE(
        char.mindscape,
        2,
        one_enemy_onField.ifOn(percent(dm.m2.enerGenRate_))
      )
    )
  ),
  registerBuff(
    'm4_crit_',
    ownBuff.combat.crit_.add(
      cmpGE(char.mindscape, 4, prod(exSpecials_used, percent(dm.m4.crit_)))
    )
  ),
  registerBuff(
    'm6_crit_dmg_',
    ownBuff.combat.crit_dmg_.add(
      cmpGE(char.mindscape, 6, prod(chain_ult_used, percent(dm.m6.crit_dmg_)))
    )
  )
)
export default sheet
