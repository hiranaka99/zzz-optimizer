import { cmpGE, prod, subscript, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import dm, { data_gen } from '@genshin-optimizer/zzz/stats/char/Aria'
import { corruptionExtension } from '../../common/vortexTiming'
import {
  allBoolConditionals,
  allNumConditionals,
  namedEntries,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  team,
  teamBuff,
} from '../../util'
import { ariaAbloom, ariaAbloomHit } from '../ariaAbloom'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Aria'

const { count } = team.common
const { char } = own
const { etherVeil, momentOfDelusion } = allBoolConditionals(key)
const { fandomPower } = allNumConditionals(
  key,
  true,
  0,
  dm.fandomPower.maxStacks
)
const pitchBonus = prod(fandomPower, percent(dm.fandomPower.anomBuildup_))
// ZenlessData e394577 Aria_Talent_01 OnHitOther. The 3.4 override
// reduces RES for this hit only, increasing its RES multiplier.
const m1Ignore = cmpGE(
  char.mindscape,
  1,
  percent(dm.m1.ether_anomBuildupResIgn_)
)
const buildupRes = ownBuff.formula.enemyAnomBuildupRes_mult_.ether

// 3.4 char_Aria_gen.json:138–141,238. OnHitOther has no filter, so it covers
// every direct hit she deals, including Sunna's Cat's Gaze when she triggers it.
// OnBuffDamageHitOther requires Aria_TriggerBuffAttack, her Perfect Pitch Abloom.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Aria_Talent_02.json#L41-L97
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Summer_UniqueSkill.json#L37-L54
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/f2c01253e8e48185c532a9cbe848b62e6787305d/Data/_unsorted/Summer_UniqueSkill_DamageManager.json#L24-L87
const m2Ignore = cmpGE(
  char.mindscape,
  2,
  sum(
    percent(dm.m2.defIgn_),
    momentOfDelusion.ifOn(percent(dm.m2.momentDefIgn_))
  )
)

// 3.4 Aria_Talent_04 checks ExChargeAttack and AttackQTE + ExQTE.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_Talent_04.json#L195-L225
// AvatarSkillDesTemplateTb.json:46406–46446,46796–46862 identifies the hits.
// TextMap_ENTemplateTb.json:68808–68810,68850,68860,68890 confirms the
// enhanced attack and identifies ExQTE as Ultimate, QTE as Chain Attack.
// Only the Robot attack adds ExChargeAttack to the shared coordinated hit 1501022.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_CoAttackManager.json#L329-L401
const m6_ether_dmg_ = ownBuff.combat.dmg_.ether.add(
  cmpGE(char.mindscape, 6, percent(dm.m6.ether_dmg_))
)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Hit rows 4 and 5 are 1501008, alone and with the coordinated 1501022.
    // Both skills get the bonus, so it covers the whole row.
    ...[4, 5].map((hit) =>
      dmgDazeAndAnomOverride(
        dm,
        'basic',
        'BasicAttackPerfectPitch',
        hit,
        { attribute: 'ether', damageType1: 'basic' },
        'atk',
        {},
        m6_ether_dmg_
      )
    ),
    // ExQTE 1501016, distinct from Chain Attack 1501015.
    dmgDazeAndAnomOverride(
      dm,
      'chain',
      'Ultimate100Energy',
      0,
      { attribute: 'ether', damageType1: 'ult' },
      'atk',
      {},
      m6_ether_dmg_
    )
  ),

  ariaAbloom,

  // 3.4 char_Aria_gen.json:221–227. Aria counts once for her specialty
  // and once for her faction. Any further match enables one squad extension.
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_MathSkill.json#L53-L92
  // https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/FileCfg/AbilityConfigTemplateTb.json#L16059-L16064
  registerBuff(
    'ability_corruptionExtension',
    corruptionExtension.add(
      cmpGE(
        sum(
          count.withSpecialty('stun'),
          count.withSpecialty('support'),
          count.withSpecialty('anomaly'),
          count.withFaction(data_gen.faction)
        ),
        3,
        dm.ability.corruptionExtension
      )
    ),
    'infer',
    true
  ),

  // Buffs
  // Listed once, with the Abloom entry below
  namedEntries('m2_defIgn_', ownBuff.combat.direct_defIgn_.add(m2Ignore)),
  registerBuff(
    'm2_defIgn_',
    ownBuff.combat.defIgn_.name(ariaAbloomHit).add(m2Ignore),
    cmpGE(char.mindscape, 2, 'infer', '')
  ),
  ...(['basic', 'special', 'exSpecial'] as const).flatMap((type) =>
    buildupRes.addWithDmgType(type, m1Ignore)
  ),
  registerBuff(
    'm1_ether_anomBuildupResIgn_',
    buildupRes.add(m1Ignore),
    cmpGE(char.mindscape, 1, 'infer', ''),
    false,
    false
  ),
  ...dm.basic.BasicAttackPerfectPitch.map((_, index) =>
    ownBuff.combat.anomBuildup_.ether
      .name(`BasicAttackPerfectPitch_${index}`)
      .add(pitchBonus)
  ),
  registerBuff(
    'fandomPower_anomBuildup_',
    ownBuff.combat.anomBuildup_.ether.add(pitchBonus),
    'infer',
    false,
    false
  ),
  registerBuff(
    'core_anomProf',
    ownBuff.combat.anomProf.add(subscript(own.char.core, dm.core.anomProf))
  ),
  registerBuff(
    'm6_ether_dmg_',
    m6_ether_dmg_,
    cmpGE(char.mindscape, 6, 'infer', ''),
    false,
    false // Listed here and applied only by the hit overrides.
  ),
  // Delusion Reprise replaces itself and can outlast Moment of Delusion.
  registerBuff(
    'etherVeil_atk',
    teamBuff.combat.atk.add(etherVeil.ifOn(dm.etherVeil.atk))
  )
)
export default sheet
