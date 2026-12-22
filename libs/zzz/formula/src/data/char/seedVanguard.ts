import {
  cmpEq,
  cmpGE,
  cmpGT,
  type NumNode,
  prod,
} from '@genshin-optimizer/pando/engine'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { allStatics, own, type TagMapNodeEntries } from '../util'

const { isVanguard } = allStatics('Seed')

/**
 * Marks Seed's Vanguard: "The Attack teammate with the highest initial ATK"
 * (3.4 char_Seed_gen.json, Core Passive). The game compares Attack Agents other
 * than Seed, whatever Seed's own ATK is:
 * https://git.mero.moe/dimbreath/ZenlessData/src/commit/5683b7f2533e61560378ff27aef418c88034064c/Data/_unsorted/Seed_UniqueSkill.json#L1912-L2005
 *
 * On equal ATK the first in the squad is picked, so that there is only one. No
 * source says whom the game picks.
 */
export function seedVanguardTeamData(
  members: readonly CharacterKey[]
): TagMapNodeEntries {
  if (!members.includes('Seed')) return []
  const candidates = members.filter(
    (key) => key !== 'Seed' && getCharacterMeta(key).specialty === 'attack'
  )
  const atk = (src: CharacterKey) => own.initial.atk.withTag({ src })
  return candidates.map((src, i) =>
    isVanguard.withTag({ src }).add(
      prod(
        1,
        ...candidates.flatMap((other, j) => {
          if (i === j) return []
          const beats = i < j ? cmpGE : cmpGT
          return [beats(atk(src), atk(other), 1)]
        })
      )
    )
  )
}

/** Gives `node` only to the Vanguard. For buffs on `notOwnBuff` */
export const forVanguard = (node: NumNode | number) =>
  cmpEq(isVanguard.withTag({ et: 'target', src: null }).sum, 1, node)
