import {
  cmpEq,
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

/**
 * Numbers the stats generator doesn't scrape: they exist only in the skill
 * description text named above each entry. Re-check them after a data bump.
 */
const textValues = {
  // Special Attack: All Voices Sing With Me, Guardian Aria: "When Robin's
  // initial Max HP exceeds 16,000, every additional 1,000 HP increases DEF by
  // {CAL:44+specialLevel*3}, up to a maximum of {CAL:440+specialLevel*30}.
  // The DEF bonus reaches its maximum when Robin's Max initial HP reaches
  // 26,000." (26,000 = 16,000 + 10 steps, so it follows from the rest.)
  guardianAria: {
    hpThreshold: 16000,
    hpStep: 1000,
    defPerStep: 44,
    defPerStepPerLevel: 3,
    maxDef: 440,
    maxDefPerLevel: 30,
  },
} as const

const key: CharacterKey = 'Robin'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

// guardianAria: Backstage Concerto is active, so the squad has Guardian Aria.
// accentBeat: Robin consumes an Accent Beat (Core Passive).
const { guardianAria, accentBeat, rousingAria } = allBoolConditionals(key)

// Guardian Aria: squad DEF from Robin's initial Max HP above the threshold,
// linear between 1,000-HP steps and capped. Accent Beat raises the DEF and its
// maximum by 25%.
const ga = textValues.guardianAria
const guardianAria_def = teamBuff.combat.def.add(
  guardianAria.ifOn(
    prod(
      min(
        sum(ga.maxDef, prod(char.special, ga.maxDefPerLevel)),
        prod(
          max(0, prod(sum(own.initial.hp, -ga.hpThreshold), 1 / ga.hpStep)),
          sum(ga.defPerStep, prod(char.special, ga.defPerStepPerLevel))
        )
      ),
      accentBeat.ifOn(sum(1, percent(dm.core.accentBeat_)), 1)
    )
  )
)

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
  registerBuff('guardianAria_def', guardianAria_def),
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
