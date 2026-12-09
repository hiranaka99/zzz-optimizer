import { prod, sum } from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  customShield,
  own,
  ownBuff,
  percent,
  register,
  registerBuff,
} from '../../util'
import {
  dmgDazeAndAnomOverride,
  entriesForChar,
  getBaseTag,
  registerAllDmgDazeAndAnom,
} from '../util'

// Numbers that exist only in Robin's skill description text, so the stats
// generator does not produce them (#6). Re-check them after a data bump.
const textValues = {
  // Special Attack: All Voices Sing With Me: "All squad members also gain
  // Harmonic Shield equal to 2% of Robin's Max initial HP for 15s."
  allVoices_shield_: 0.02,
  // Special Attack: Songs in Harmony: "grants all squad members Harmonic
  // Shield equal to 4% of Robin's Max initial HP for 15s."
  songsInHarmony_shield_: 0.04,
  // EX Special Attack: Seismic Chorus: "grants all squad members Harmonic
  // Shield equal to 8% of Robin's Max initial HP for 15s."
  seismicChorus_shield_: 0.08,
  // Entry Skill: Moment of Starglow: "grants all squad members Harmonic
  // Shield equal to 4% of her Max initial HP for 15s."
  starglow_shield_: 0.04,
  // EX Special Attack: Seismic Chorus: "Robin's heavy attack DMG is
  // additionally increased based on {CAL:0.44+AvatarSkillLevel(1)*0.08,100,2}%
  // of her Max HP."
  seismicChorus_hp_: 0.44,
  seismicChorus_hp_perLevel_: 0.08,
} as const

const key: CharacterKey = 'Robin'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const baseTag = getBaseTag(data_gen)

const { char } = own

// Share of her Max HP that Seismic Chorus adds as flat DMG (#27 multiplies it
// by dm.m6.flat_dmg_mult at M6)
const seismicChorus_hp_ = sum(
  percent(textValues.seismicChorus_hp_),
  prod(char.special, percent(textValues.seismicChorus_hp_perLevel_))
)
const exSpecial_flat_dmg = ownBuff.combat.flat_dmg.add(
  prod(own.final.hp, seismicChorus_hp_)
)
// Buffs that apply to the Seismic Chorus hit only (#27 adds its M6 CRIT Rate)
const seismicChorusBuffs = [exSpecial_flat_dmg]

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
    harmonicShield(textValues.allVoices_shield_)
  ),
  ...customShield(
    'songsInHarmony_shield',
    harmonicShield(textValues.songsInHarmony_shield_)
  ),
  ...customShield(
    'seismicChorus_shield',
    harmonicShield(textValues.seismicChorus_shield_)
  ),
  ...customShield(
    'starglow_shield',
    harmonicShield(textValues.starglow_shield_)
  ),
  ...customShield('core_maxShield', harmonicShield(dm.core.maxShield_)),

  // Buffs
  registerBuff(
    'exSpecial_flat_dmg',
    exSpecial_flat_dmg,
    undefined,
    false,
    false
  )
)
export default sheet
