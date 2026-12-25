import type { CharacterKey } from '@genshin-optimizer/zzz/consts'

/** The Optimize page of an Agent, or without one, of the Agent used last. */
export const optimizeAddress = (agent?: CharacterKey) =>
  agent ? `/optimize/${agent}` : '/optimize'
