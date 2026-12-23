import {
  cmpGE,
  max,
  min,
  type NumNode,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Phoenix'
import {
  allBoolConditionals,
  customDmg,
  customHeal,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  statScaledBaseDmg,
  team,
  teamBuff,
} from '../../util'
import { abloomSource, listAbloom } from '../abloomSource'
import {
  anomalyCritBuff,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Phoenix'
const baseTag = getBaseTag(data_gen)

const { char } = own

const { basicAbloom, ultAbloom, sear, m4Abloom } = allBoolConditionals(key)

// Each of Phoenix's Abloom triggers is its own attack with its own
// OverrideFinalDamageRatio, so its multiplier replaces the anomaly's on every
// attribute (#300).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Pheony_UniqueSkill.json#L196-L330
const basicAbloomMult = sum(
  percent(2.25),
  prod(percent(0.2), sum(char.basic, -1))
)
const ultAbloomMult = sum(percent(3), prod(percent(0.27), sum(char.chain, -1)))
const m4AbloomMult = percent(dm.m4.anom_mv_mult_)
const m4AbloomActive = (value: number | NumNode) =>
  cmpGE(char.mindscape, 4, m4Abloom.ifOn(value))
const abloomCritDmg = percent(0.4)
// M6's DEF ignore covers only hits with the tags of Phoenix's own triggers:
// `Pheony_TriggerBuffAttack_Brust` (Basic), `_SwitchIn_Ex` (Ultimate) and
// `_Talent03` (M4).
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Pheony_Talent_04.json#L13-L56
// The hook also lists `Pheony_CardS3_Base_02_GPAbloom`. That is a 300% Abloom on
// Perfect Block from the Lost Void Gear "[Phoenix] Weightless Skies", not part
// of Phoenix's kit, so it isn't modelled.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Pheony_BlockManager.json#L542-L621
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/TextMap/TextMap_ENTemplateTb.json#L87836-L87838
const abloomDefIgn = {
  name: 'm6_abloom_defIgn_',
  value: cmpGE(char.mindscape, 6, percent(dm.m6.abloom_defIgn_)),
}

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(key, dm),

  // The fixed part of the heal. The game also returns the HP that Ultimate:
  // Perpetual Resurrection consumed (`AS_RecoverHP`), which has no fixed value.
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1641.json#L1072
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Pheony_ExQTE_HpManager.json#L192-L197
  // That file's 0.2 for `AS_RecoverHP_Extra` is a default, which the 0.1 of
  // `Pheony_ExQTE` replaces:
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Pheony_ExQTE_HpManager.json#L64-L90
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Pheony_ExQTE.json#L330-L333
  customHeal('soulSearchingBlaze_heal', prod(own.final.hp, percent(0.1))),
  // The dump's 0.3 for `AS_ReviveHPRatio` is a placeholder. The game uses 50%:
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1641.json#L1701
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Pheony_AutoRebirth.json#L321-L326
  customHeal('rebirth_heal', prod(own.final.hp, percent(dm.core.hpRecovery))),

  // Buffs
  abloomSource({
    name: 'basicAbloomDmg',
    owner: key,
    active: basicAbloom.ifOn(1),
    multiplier: basicAbloomMult,
    bonuses: {
      anom_crit_dmg_: {
        name: 'basic_abloom_anom_crit_dmg_',
        value: abloomCritDmg,
      },
      defIgn_: abloomDefIgn,
    },
  }),
  listAbloom(
    'basic_abloom_anom_mv_mult_',
    'anom_mv_mult_',
    basicAbloom.ifOn(basicAbloomMult)
  ),
  listAbloom(
    'basic_abloom_anom_crit_dmg_',
    'anom_crit_dmg_',
    basicAbloom.ifOn(abloomCritDmg)
  ),
  abloomSource({
    name: 'ultAbloomDmg',
    owner: key,
    active: ultAbloom.ifOn(1),
    multiplier: ultAbloomMult,
    bonuses: {
      anom_crit_dmg_: {
        name: 'ult_abloom_anom_crit_dmg_',
        value: abloomCritDmg,
      },
      defIgn_: abloomDefIgn,
    },
  }),
  listAbloom(
    'ult_abloom_anom_mv_mult_',
    'anom_mv_mult_',
    ultAbloom.ifOn(ultAbloomMult)
  ),
  listAbloom(
    'ult_abloom_anom_crit_dmg_',
    'anom_crit_dmg_',
    ultAbloom.ifOn(abloomCritDmg)
  ),
  registerBuff(
    'core_anomProf',
    ownBuff.combat.anomProf.add(subscript(char.core, dm.core.anomProf))
  ),
  // Sear's CRIT covers AbnormalDamage hits (#302). That excludes Disorder:
  // Promeia lists AbnormalDamage and the Disorder group as separate cases. It
  // includes Vortex: Velina's team buff matches AbnormalDamage hits of the
  // Catalysis (Vortex) group, and leaves Disorder out of that list. It includes
  // Abloom: the kit text says Phoenix's own Abloom can crit, and only Sear lets
  // it (#449, `libs/zzz/docs/abnormal-damage.md`).
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Pheony_UniqueSkill.json#L700-L756
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Promeia_MathSkill.json#L73-L87
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Velina_CardS3_Base_01.json#L129-L152
  // https://github.com/genshin-optimizer/zzz-hakushin-data/blob/c89ce79abd9abf83c8e90df0a22bbc9ca4df860f/character/1641.json#L278
  ...anomalyCritBuff(
    'core_anom_crit_',
    teamBuff.combat.anom_crit_,
    sear.ifOn(
      min(
        percent(1),
        sum(
          percent(dm.core.anom_crit_),
          prod(
            max(0, sum(own.initial.anomMas, -dm.core.anomMasteryThreshold)),
            percent(dm.core.anom_crit_step)
          )
        )
      )
    )
  ),
  ...anomalyCritBuff(
    'core_anom_crit_dmg_',
    teamBuff.combat.anom_crit_dmg_,
    sear.ifOn(percent(subscript(char.core, dm.core.anom_crit_dmg_)))
  ),
  customDmg(
    'core_dmg',
    { ...baseTag, damageType1: 'exSpecial' },
    sear.ifOn(
      statScaledBaseDmg(own.final.atk, subscript(char.core, dm.core.dmg))
    )
  ),
  ...anomalyCritBuff(
    'ability_anom_crit_dmg_',
    teamBuff.combat.anom_crit_dmg_,
    cmpGE(
      sum(
        team.common.count.withSpecialty('anomaly'),
        team.common.count.withFaction('KrampusComplianceAuthority')
      ),
      3,
      sear.ifOn(percent(dm.ability.anomaly_crit_dmg_))
    )
  ),
  ...anomalyCritBuff(
    'm1_anom_crit_dmg_',
    teamBuff.combat.anom_crit_dmg_,
    cmpGE(char.mindscape, 1, sear.ifOn(prod(dm.m1.anom_crit_dmg_)))
  ),
  registerBuff(
    'm2_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 2, sear.ifOn(percent(dm.m2.common_dmg_)))
    )
  ),
  abloomSource({
    name: 'm4AbloomDmg',
    owner: key,
    active: m4AbloomActive(1),
    multiplier: m4AbloomMult,
    bonuses: { defIgn_: abloomDefIgn },
  }),
  listAbloom(
    'm4_abloom_anom_mv_mult_',
    'anom_mv_mult_',
    m4AbloomActive(m4AbloomMult)
  ),
  registerBuff(
    'm6_resIgn_',
    ownBuff.combat.resIgn_.add(cmpGE(char.mindscape, 6, percent(dm.m6.resIgn_)))
  ),
  listAbloom(abloomDefIgn.name, 'defIgn_', abloomDefIgn.value)
)
export default sheet
