import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import { register } from '../../util'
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
  )
)
export default sheet
