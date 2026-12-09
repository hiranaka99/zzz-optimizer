import {
  cmpEq,
  cmpGE,
  min,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  own,
  percent,
  register,
  registerBuff,
  target,
  team,
  teamBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

const key: CharacterKey = 'Robin'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

const { rousingAria } = allBoolConditionals(key)

const sheet = register(
  key,
  // Handles base stats, core stats and Mindscapes 3 + 5
  entriesForChar(data_gen),

  // Formulas
  ...registerAllDmgDazeAndAnom(
    key,
    dm,
    // Songs in Harmony, Seismic Chorus and Perfect Rhythm are Aftershocks
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'SpecialAttackSongsInHarmony',
      0,
      { ...baseTag, damageType1: 'special', damageType2: 'aftershock' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'special',
      'EXSpecialAttackSeismicChorus',
      0,
      { ...baseTag, damageType1: 'exSpecial', damageType2: 'aftershock' },
      'atk'
    ),
    dmgDazeAndAnomOverride(
      dm,
      'assist',
      'AssistFollowUpPerfectRhythm',
      0,
      { ...baseTag, damageType1: 'assistFollowUp', damageType2: 'aftershock' },
      'atk'
    )
  ),

  // Buffs
  registerBuff(
    'core_common_dmg_',
    teamBuff.combat.common_dmg_.add(
      rousingAria.ifOn(percent(subscript(char.core, dm.core.common_dmg_)))
    )
  ),
  // Stun agents gain ATK while the squad has another Armorer or Stun agent
  registerBuff(
    'ability_atk',
    teamBuff.combat.atk.add(
      cmpGE(
        sum(
          team.common.count.withSpecialty('armorer'),
          team.common.count.withSpecialty('stun')
        ),
        1,
        cmpEq(
          target.char.specialty,
          'stun',
          min(
            dm.ability.maxAtk,
            sum(dm.ability.atk, prod(char.lvl, dm.ability.atkPerLevel))
          )
        )
      )
    )
  )
)
export default sheet
