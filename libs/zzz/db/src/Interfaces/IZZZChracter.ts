import type { DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import type { ICharacter } from '@genshin-optimizer/zzz/schema'

export interface ICharMeta {
  description: string
  /** Talent sheet categories collapsed in the optimize target picker / stats panel. */
  collapsedOptCategories: string[]
  /** Whether other Agents' searches leave this Agent's gear out. */
  keepGear?: boolean
}

export interface ICachedCharacter extends ICharacter {
  equippedDiscs: Record<DiscSlotKey, string | undefined>
  equippedWengine?: string | undefined
}
