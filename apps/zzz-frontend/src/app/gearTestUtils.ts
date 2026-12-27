import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  type CharacterKey,
  type DiscSlotKey,
  discSlotToMainStatKeys,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc, ZzzDatabase } from '@genshin-optimizer/zzz/db'
import type { IDisc } from '@genshin-optimizer/zzz/schema'

/** With an explicit ID, store the disc as-is. Only new discs get a generated ID and date. */
export function addDisc(
  database: ZzzDatabase,
  slotKey: DiscSlotKey,
  { id, ...change }: Partial<ICachedDisc> = {}
) {
  const disc: IDisc = {
    slotKey,
    setKey: 'SwingJazz',
    rarity: 'S',
    mainStatKey: discSlotToMainStatKeys[slotKey][0],
    level: 0,
    substats: [
      { key: 'crit_', upgrades: 1 },
      { key: 'crit_dmg_', upgrades: 1 },
      { key: 'pen', upgrades: 1 },
      { key: 'anomProf', upgrades: 1 },
    ],
    location: '',
    lock: false,
    trash: false,
    ...change,
  }
  if (id === undefined) return database.discs.new(disc)
  database.discs.set(id, disc)
  return id
}

/** A six-disc build for Optimize, with one candidate per slot. */
export function addSearchDiscs(
  database: ZzzDatabase,
  wornBy: Partial<Record<DiscSlotKey, CharacterKey>> = {}
) {
  return objKeyMap(allDiscSlotKeys, (slotKey) =>
    addDisc(database, slotKey, {
      setKey: slotKey <= '4' ? 'AstralVoice' : 'BloodwingNocturne',
      level: 15,
      substats: [
        { key: 'atk_', upgrades: 2 },
        { key: 'def_', upgrades: 2 },
        { key: 'crit_', upgrades: 2 },
        { key: 'crit_dmg_', upgrades: 2 },
      ],
      location: wornBy[slotKey] ?? '',
    })
  )
}
