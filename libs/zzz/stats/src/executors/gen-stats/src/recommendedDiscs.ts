import {
  type CharacterKey,
  type DiscMainStatKey,
  type DiscSetKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import {
  DiscIdMap,
  discMainStatIdMap,
  type FairyRecommend,
} from '@genshin-optimizer/zzz/dm'
import type { RecommendedDiscs } from '../../../recommendedDiscs'

/**
 * Every disc set the game names for an Agent, in its main picks and its
 * alternative builds, and the main stats it names for slots 4 to 6.
 * An unknown set or stat is an error, so that new game data can't be dropped
 * unnoticed.
 */
export function extractRecommendedDiscs(
  key: CharacterKey,
  { Slot4, Slot2, SlotSub, AltBuild = [] }: Partial<FairyRecommend>
): RecommendedDiscs {
  const setIds = [
    Slot4,
    Slot2,
    SlotSub,
    ...AltBuild.flatMap(({ SuitList }) => SuitList),
  ].filter((id) => id !== undefined)
  const sets = [...new Set(setIds)].map((id) => {
    const set = (DiscIdMap as Record<string, DiscSetKey>)[id]
    if (!set) throw new Error(`${key}: unknown recommended disc set ${id}`)
    return set
  })
  const mainStats = (slot: '4' | '5' | '6'): DiscMainStatKey[] =>
    (AltBuild[+slot - 4]?.PartSubList ?? []).map((id) => {
      const stat = discMainStatIdMap[id]
      if (!discSlotToMainStatKeys[slot].includes(stat))
        throw new Error(`${key}: slot ${slot} can't have main stat ${id}`)
      return stat
    })
  return {
    sets,
    slot4: mainStats('4'),
    slot5: mainStats('5'),
    slot6: mainStats('6'),
  }
}
