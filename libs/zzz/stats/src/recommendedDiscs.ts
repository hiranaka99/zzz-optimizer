import type {
  CharacterKey,
  DiscMainStatKey,
  DiscSetKey,
} from '@genshin-optimizer/zzz/consts'
import recommendations from './recommendedDiscs_gen.json'

/**
 * The disc sets and main stats the game itself names for an Agent, unranked.
 * A list is empty when the game names none.
 */
export type RecommendedDiscs = {
  sets: DiscSetKey[]
  slot4: DiscMainStatKey[]
  slot5: DiscMainStatKey[]
  slot6: DiscMainStatKey[]
}

export function getRecommendedDiscs(key: CharacterKey): RecommendedDiscs {
  return (recommendations as Record<CharacterKey, RecommendedDiscs>)[key]
}
