import {
  cmpEq,
  cmpGE,
  max,
  min,
  prod,
  subscript,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { allStats, mappedStats } from '@genshin-optimizer/zzz/stats'
import {
  allBoolConditionals,
  member0,
  member1,
  member2,
  own,
  percent,
  register,
  registerBuff,
  teamBuff,
} from '../../util'
import { entriesForChar, registerAllDmgDazeAndAnom } from '../util'

const key: CharacterKey = 'Sunna'
const data_gen = allStats.char[key]
const dm = mappedStats.char[key]
const { angelicChordination, etherVeil, otherEtherVeil } =
  allBoolConditionals(key)

// Delusion Reprise replaces itself (HakushinData c89ce79, character/1491.json:706
// and 1501.json:1335). Credit Aria if both are on. A team read excludes saved
// conditionals for agents no longer in the squad.
const ariaVeil = max(
  ...[member0, member1, member2].map(
    (member) =>
      member.withTag({ sheet: 'Aria', qt: 'cond', q: 'etherVeil', dst: key })
        .max
  )
)
// M2 grants ATK in any Veil, independently of the Cat's Gaze upgrade.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_Talent_02.json#L81-L172
const inVeil = max(ariaVeil, etherVeil.ifOn(1), otherEtherVeil.ifOn(1))

// property(Attack) reads initial ATK. The grant remains fractional up to the cap.
// https://git.mero.moe/dimbreath/ZenlessData/src/commit/9989e32a43348f6d56f28f64a71b1eb9d0b0930a/Data/_unsorted/Summer_UniqueSkill.json#L215-L224
const coreAtk = min(
  subscript(own.char.core, dm.core.max_atk),
  prod(own.initial.atk, percent(subscript(own.char.core, dm.core.atk_)))
)

const sheet = register(
  key,
  entriesForChar(data_gen),
  ...registerAllDmgDazeAndAnom(key, dm),
  registerBuff(
    'core_atk',
    teamBuff.combat.atk.add(angelicChordination.ifOn(coreAtk))
  ),
  registerBuff(
    'etherVeil_atk',
    teamBuff.combat.atk.add(
      etherVeil.ifOn(cmpEq(ariaVeil, 0, dm.etherVeil.atk))
    )
  ),
  registerBuff(
    'm2_atk_',
    teamBuff.combat.atk_.add(
      cmpGE(own.char.mindscape, 2, cmpGE(inVeil, 1, percent(dm.m2.atk_)))
    ),
    cmpGE(own.char.mindscape, 2, 'infer', '')
  )
)
export default sheet
