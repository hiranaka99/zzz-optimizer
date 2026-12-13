import { cmpGE } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allListConditionals,
  allNumConditionals,
  enemyDebuff,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Aria'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]

const { char } = own

// 3.4 Aria_Talent_04 checks ExChargeAttack and AttackQTE + ExQTE.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_Talent_04.json#L195-L225
// AvatarSkillDesTemplateTb.json:46406–46446,46796–46862 identifies the hits.
// TextMap_ENTemplateTb.json:68808–68810,68850,68860,68890 confirms the
// enhanced attack and identifies ExQTE as Ultimate, QTE as Chain Attack.
// Only the Robot attack adds ExChargeAttack to the shared coordinated hit.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/e3945772bb3b498399f898d27d2ac4addbeac3c4/Data/_unsorted/Aria_CoAttackManager.json#L329-L401
const m6_ether_dmg_ = ownBuff.combat.dmg_.ether.add(
  cmpGE(char.mindscape, 6, percent(dm.m6.ether_dmg_))
)

// TODO: Add conditionals
const { listConditional } = allListConditionals(key, ['val1', 'val2'])
const { numConditional } = allNumConditionals(key, true, 0, 2)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Generated targets 4 and 5 are 1501008 and its 1501022 component.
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

  // Buffs
  registerBuff(
    'm6_ether_dmg_',
    m6_ether_dmg_,
    cmpGE(char.mindscape, 6, 'infer', ''),
    false,
    false // Listed here and applied only by the hit overrides.
  ),
  registerBuff(
    'team_dmg_',
    teamBuff.combat.common_dmg_.add(listConditional.map({ val1: 1, val2: 2 }))
  ),
  registerBuff('enemy_defRed_', enemyDebuff.common.defRed_.add(numConditional))
)
export default sheet
