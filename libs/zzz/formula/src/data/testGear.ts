import type { DiscSetKey, WengineKey } from '@genshin-optimizer/zzz/consts'
import { allWengineKeys } from '@genshin-optimizer/zzz/consts'
import { discTagMapNodeEntries, wengineTagMapNodeEntries } from '..'

export type GearKey = DiscSetKey | WengineKey

const isWengine = (gear: GearKey): gear is WengineKey =>
  (allWengineKeys as readonly string[]).includes(gear)

/** A Lv. 60 W-Engine, or 4 pieces of a disc set, for its wearer */
export const gearEntries = (gear: GearKey, phase: 1 | 5 = 1) =>
  isWengine(gear)
    ? wengineTagMapNodeEntries({
        key: gear,
        level: 60,
        modification: 5,
        phase,
      })
    : discTagMapNodeEntries({}, { [gear]: 4 })
