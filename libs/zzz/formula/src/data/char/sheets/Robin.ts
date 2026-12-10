import {
  cmpEq,
  cmpGE,
  max,
  min,
  type NumNode,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  customShield,
  own,
  ownBuff,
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
 * Numbers that no generated stat carries (#6). Each one exists only in the
 * skill description text (`char_Robin_gen.json`) or as an unparsed `{CAL:…}`
 * string in `calcedParams` of `libs/zzz/stats/Data/Characters/Robin.json`,
 * which no sheet reads. The source strings are quoted verbatim above each
 * entry: search for them after a data bump and re-check the numbers.
 *
 * A value that grows with the Special Attack level is a `{ base, perLevel }`
 * pair, read with `atSpecialLevel`.
 */
const textValues = {
  // Special Attack: All Voices Sing With Me. Description text: "When Robin's
  // initial Max HP exceeds 16,000, every additional 1,000 HP increases DEF by
  // <ct color=#2BAD00>{CAL:44+AvatarSkillLevel(1)*3,1,3}</ct>, up to a maximum
  // of <ct color=#2BAD00>{CAL:440+AvatarSkillLevel(1)*30,1,2}</ct>." and "The
  // DEF bonus reaches its maximum when Robin's Max initial HP reaches 26,000."
  // (26,000 = 16,000 + 10 steps, so it follows from the rest.)
  // calcedParams.special.SpecialAttackAllVoicesSingWithMe:
  // "{CAL:44+specialLevel*3,1,3}" and "{CAL:440+specialLevel*30,1,2}"
  guardianAria: {
    hpThreshold: 16000,
    hpStep: 1000,
    defPerStep: { base: 44, perLevel: 3 },
    maxDef: { base: 440, perLevel: 30 },
  },
  // Share of Robin's initial Max HP that each skill grants as Harmonic Shield.
  // Description text only; a tooltip tag ends right before each quote.
  shieldShare: {
    // Special Attack: All Voices Sing With Me: "equal to 2% of Robin's Max
    // initial HP for 15s."
    allVoices: 0.02,
    // Special Attack: Songs in Harmony: "equal to 4% of Robin's Max initial HP
    // for 15s."
    songsInHarmony: 0.04,
    // EX Special Attack: Seismic Chorus: "equal to 8% of Robin's Max initial HP
    // for 15s."
    seismicChorus: 0.08,
    // Entry Skill: Moment of Starglow: "equal to 4% of her Max initial HP for
    // 15s."
    starglow: 0.04,
  },
  // EX Special Attack: Seismic Chorus. Description text: "Robin's heavy attack
  // DMG is additionally increased based on
  // <ct color=#2BAD00>{CAL:0.44+AvatarSkillLevel(1)*0.08,100,2}%</ct> of her
  // Max HP."
  // calcedParams.special.EXSpecialAttackSeismicChorus:
  // "{CAL:0.44+specialLevel*0.08,100,2}%"
  seismicChorus_hp_: { base: 0.44, perLevel: 0.08 },
} as const

const key: CharacterKey = 'Robin'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

// guardianAria: Backstage Concerto is active, so the squad has Guardian Aria.
// accentBeat: Robin consumes an Accent Beat (Core Passive).
// aftershock: Robin used an Aftershock (Mindscape 2).
const { guardianAria, accentBeat, rousingAria, aftershock } =
  allBoolConditionals(key)

/**
 * A `textValues` pair at Robin's Special Attack level. `unit` wraps both
 * numbers, e.g. `percent`.
 */
const atSpecialLevel = (
  { base, perLevel }: { base: number; perLevel: number },
  unit: (value: number) => number | NumNode = (value) => value
) => sum(unit(base), prod(char.special, unit(perLevel)))

// Guardian Aria: squad DEF from Robin's initial Max HP above the threshold,
// linear between 1,000-HP steps and capped. Accent Beat raises the DEF and its
// maximum by 25%.
const guardianAriaValues = textValues.guardianAria
const guardianAria_def = teamBuff.combat.def.add(
  guardianAria.ifOn(
    prod(
      min(
        atSpecialLevel(guardianAriaValues.maxDef),
        prod(
          max(
            0,
            prod(
              sum(own.initial.hp, -guardianAriaValues.hpThreshold),
              1 / guardianAriaValues.hpStep
            )
          ),
          atSpecialLevel(guardianAriaValues.defPerStep)
        )
      ),
      accentBeat.ifOn(sum(1, percent(dm.core.guardianAria_def_)), 1)
    )
  )
)

// Flat DMG that Seismic Chorus gains per point of her Max HP. Mindscape 6
// multiplies it ("increases to 200%").
const seismicChorus_flatDmgPerHp = prod(
  atSpecialLevel(textValues.seismicChorus_hp_, percent),
  cmpGE(char.mindscape, 6, dm.m6.flat_dmg_mult, 1)
)
const exSpecial_flat_dmg = ownBuff.combat.flat_dmg.add(
  prod(own.final.hp, seismicChorus_flatDmgPerHp)
)
// Mindscape 6: "Seismic Chorus is guaranteed to CRIT."
const m6_exSpecial_crit_ = ownBuff.combat.crit_.add(
  cmpGE(char.mindscape, 6, percent(1))
)
// Buffs that apply to the Seismic Chorus hit only
const seismicChorusBuffs = [exSpecial_flat_dmg, m6_exSpecial_crit_]

// Harmonic Shield: a share of Robin's initial Max HP
const harmonicShield = (share: number) => prod(own.initial.hp, percent(share))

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
      'atk',
      undefined,
      ...seismicChorusBuffs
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

  // Harmonic Shield granted by each skill, and the maximum (Core Skill)
  ...customShield(
    'allVoices_shield',
    harmonicShield(textValues.shieldShare.allVoices)
  ),
  ...customShield(
    'songsInHarmony_shield',
    harmonicShield(textValues.shieldShare.songsInHarmony)
  ),
  ...customShield(
    'seismicChorus_shield',
    harmonicShield(textValues.shieldShare.seismicChorus)
  ),
  ...customShield(
    'starglow_shield',
    harmonicShield(textValues.shieldShare.starglow)
  ),
  ...customShield('core_maxShield', harmonicShield(dm.core.maxShield_)),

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
  ),
  registerBuff(
    'exSpecial_flat_dmg',
    exSpecial_flat_dmg,
    undefined,
    false,
    false
  ),
  registerBuff(
    'm1_defIgn_',
    teamBuff.combat.defIgn_.add(
      cmpGE(char.mindscape, 1, accentBeat.ifOn(percent(dm.m1.defIgn_)))
    )
  ),
  registerBuff(
    'm2_resIgn_',
    teamBuff.combat.resIgn_.add(
      cmpGE(char.mindscape, 2, aftershock.ifOn(percent(dm.m2.resIgn_)))
    )
  ),
  registerBuff(
    'm4_common_dmg_',
    ownBuff.combat.common_dmg_.add(
      cmpGE(char.mindscape, 4, percent(dm.m4.common_dmg_))
    )
  ),
  registerBuff(
    'm6_sharp_dmg_',
    teamBuff.combat.sharp_dmg_.add(
      cmpGE(char.mindscape, 6, guardianAria.ifOn(percent(dm.m6.sharp_dmg_)))
    )
  ),
  registerBuff(
    'm6_exSpecial_crit_',
    m6_exSpecial_crit_,
    undefined,
    false,
    false
  )
)
export default sheet
