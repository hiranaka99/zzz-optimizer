import {
  allCharacterKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'

/** The Optimize page of an Agent, or without one, of the Agent used last. */
export const optimizeAddress = (agent?: CharacterKey) =>
  agent ? `/optimize/${agent}` : '/optimize'

/**
 * The Agent named by the part of an address after its page, such as `Anby` of
 * `/optimize/Anby`. Null if no Agent has that name, undefined without a name.
 */
export function agentInAddress(name: string | undefined) {
  const key = name?.replace(/\/+$/, '')
  return key
    ? (allCharacterKeys.find((agent) => agent === key) ?? null)
    : undefined
}
