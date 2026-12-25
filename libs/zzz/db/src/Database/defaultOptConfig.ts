import { shallowCompareObj } from '@genshin-optimizer/common/util'
import {
  allDiscSetKeys,
  type CharacterKey,
  type DiscSetKey,
  disc2pEffect,
} from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { getRecommendedDiscs } from '@genshin-optimizer/zzz/stats/recommended-discs'
import type { ZzzDatabase } from './Database'
import {
  initialOptConfig,
  type OptConfig,
} from './DataManagers/OptConfigDataManager'
import { initialTeam } from './DataManagers/TeamDataManager'

/** A set without 2-piece stats has no equals, as nothing is known to compare. */
const sameDisc2pEffect = (a: DiscSetKey, b: DiscSetKey) =>
  !!Object.keys(disc2pEffect[a]).length &&
  shallowCompareObj(disc2pEffect[a], disc2pEffect[b])

/** The sets, then every other set with the same 2-piece stats and values. */
const withEqual2p = (sets: DiscSetKey[]) => [
  ...sets,
  ...allDiscSetKeys.filter(
    (key) =>
      !sets.includes(key) && sets.some((set) => sameDisc2pEffect(set, key))
  ),
]

/** What an Agent's filters start as, and what Reset goes back to. */
export const defaultOptConfig = (characterKey: CharacterKey): OptConfig => {
  const config = initialOptConfig()
  const { sets, slot4, slot5, slot6 } = getRecommendedDiscs(characterKey)
  return {
    ...config,
    // No set means any set, but no main stat would rule out every disc.
    setFilter2: withEqual2p(sets),
    setFilter4: [...sets],
    slot4: slot4.length ? [...slot4] : config.slot4,
    slot5: slot5.length ? [...slot5] : config.slot5,
    slot6: slot6.length ? [...slot6] : config.slot6,
    wEngineTypes: [getCharacterMeta(characterKey).specialty],
  }
}

/** Start the filters of the Agent that this squad is for. */
export function createOptConfig(db: ZzzDatabase, key: CharacterKey) {
  const team = db.teams.get(key) ?? initialTeam(key)
  const { optConfigs } = db
  const optConfigId = optConfigs.generateKey()
  optConfigs.setNeeded(optConfigId, defaultOptConfig(key))
  db.teams.setNeeded(key, {
    ...team,
    teammates: team.teammates.map((t) =>
      t.characterKey === key ? { ...t, optConfigId } : t
    ),
  })
}
