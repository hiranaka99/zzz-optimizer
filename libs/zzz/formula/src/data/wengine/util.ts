import { registerEquipment } from '@genshin-optimizer/game-opt/formula'
import type { NumNode } from '@genshin-optimizer/pando/engine'
import {
  cmpEq,
  cmpGE,
  prod,
  subscript,
  sum,
} from '@genshin-optimizer/pando/engine'
import {
  allMilestoneKeys,
  maxLevel,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import {
  getWengineBaseStat,
  getWengineStat,
} from '@genshin-optimizer/zzz/stats/wengine'
import type {
  DamageType,
  Read,
  Tag,
  TagMapNodeEntries,
  TagMapNodeEntry,
} from '../util'
import { own, ownBuff, registerBuff, registerDmgTypeBuff } from '../util'

/** Registers the W-Engine's base stats, second stat and `data`. */
export function registerWengine(
  key: WengineKey,
  ...data: (TagMapNodeEntry | TagMapNodeEntries)[]
): TagMapNodeEntries {
  return registerEquipment<Tag>(key, 'wengine', entriesForWengine(key), ...data)
}

function entriesForWengine(key: WengineKey): TagMapNodeEntries {
  const { lvl, modification } = own.wengine
  const { base_statkey, second_statkey, second_statvalue } = getWengineStat(key)
  const wengineCount = own.common.count.sheet(key)
  // Pando has no floor operation. Store one row per modification, indexed by level.
  const rowSize = maxLevel + 1
  const baseStats = allMilestoneKeys.flatMap((mod) =>
    Array.from({ length: rowSize }, (_, level) =>
      getWengineBaseStat(key, level, mod)
    )
  )
  return [
    ownBuff.base[base_statkey].add(
      cmpGE(
        wengineCount,
        1,
        subscript(sum(prod(modification, rowSize), lvl), baseStats)
      )
    ),
    // Sub stat
    // second_statvalue * (1 + 0.3 * modification)
    ownBuff.initial[second_statkey].add(
      cmpGE(
        wengineCount,
        1,
        prod(second_statvalue, sum(1, prod(0.3, modification)))
      )
    ),
  ]
}

/**
 * The checks that a W-Engine's passive needs: it is equipped, by an Agent of its
 * specialty.
 * @returns `gate` makes a value 0 without them, `shown` hides a listing without
 * them. Both `buff` and `dmgTypeBuff` use `shown`. Wrap the value in `gate`.
 */
export function wengineBuffs(key: WengineKey) {
  const count = own.common.count.sheet(key)
  const { type } = getWengineStat(key)
  const shown = cmpGE(
    count,
    1,
    cmpEq(type, own.char.specialty, 'infer', ''),
    ''
  )
  return {
    gate: (value: NumNode) =>
      cmpGE(count, 1, cmpEq(type, own.char.specialty, value)),
    shown,
    buff: (
      name: string,
      entries: TagMapNodeEntry | TagMapNodeEntries,
      team?: boolean
    ) => registerBuff(name, entries, shown, team),
    dmgTypeBuff: (
      name: string,
      stat: Read,
      types: readonly DamageType[],
      value: NumNode,
      listedStat?: Read
    ) =>
      registerDmgTypeBuff(name, stat, types, value, {
        cond: shown,
        listedStat,
      }),
  }
}
