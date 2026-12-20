import {
  allCharacterKeys,
  allDiscSetKeys,
  allLocationKeys,
  allWengineKeys,
} from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { z } from 'zod'
import {
  liveAgent,
  liveDisc,
  liveSnapshot,
  liveWengine,
} from '../../lib/liveImport/schema'

// Fetcher can know catalog entries that this version cannot yet import.
// Keep the shared wire checks, then resolve keys against the local catalog.
const location = z.enum(allLocationKeys)
const agent = liveAgent
  .safeExtend({ key: z.enum(allCharacterKeys) })
  .refine((a) => getCharacterMeta(a.key)?.specialty === a.specialty)
const disc = liveDisc.safeExtend({ location, setKey: z.enum(allDiscSetKeys) })
const wengine = liveWengine.safeExtend({
  location,
  key: z.enum(allWengineKeys),
})
export const snapshotSchema = liveSnapshot.safeExtend({
  agents: z.array(agent),
  discs: z.array(disc),
  wengines: z.array(wengine),
})
export type Inventory = z.infer<typeof snapshotSchema>
