import {
  allDiscSlotKeys,
  type DiscMainStatKey,
  type DiscSetKey,
  type DiscSlotKey,
  type DiscSubStatKey,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc } from '@genshin-optimizer/zzz/db'

/**
 * Three discs for each slot: one for CRIT, one for Anomalies and one for ATK.
 * Few enough to compare a search with every possible build.
 */
export function smallInventory(attribute: {
  dmg: DiscMainStatKey
  set: DiscSetKey
}) {
  const kinds: Record<
    string,
    {
      sets: [four: DiscSetKey, two: DiscSetKey]
      main: Partial<Record<DiscSlotKey, DiscMainStatKey>>
      substats: DiscSubStatKey[]
    }
  > = {
    crit: {
      sets: ['WoodpeckerElectro', 'BranchBladeSong'],
      main: { '4': 'crit_dmg_', '5': attribute.dmg, '6': 'atk_' },
      substats: ['crit_', 'crit_dmg_', 'def', 'hp', 'pen'],
    },
    anomaly: {
      sets: ['FreedomBlues', attribute.set],
      main: { '4': 'anomProf', '5': 'pen_', '6': 'anomMas_' },
      substats: ['anomProf', 'atk_', 'def_', 'hp', 'pen'],
    },
    atk: {
      sets: [attribute.set, 'WoodpeckerElectro'],
      main: { '4': 'atk_', '5': 'atk_', '6': 'atk_' },
      substats: ['atk_', 'pen', 'anomProf', 'crit_', 'crit_dmg_'],
    },
  }
  const flat = { '1': 'hp', '2': 'atk', '3': 'def' } as const
  const discsOf = (slotKey: DiscSlotKey): ICachedDisc[] =>
    Object.entries(kinds).map(([kind, { sets, main, substats }], i) => {
      const mainStatKey = main[slotKey] ?? flat[slotKey as keyof typeof flat]
      return {
        id: `${kind}-${slotKey}`,
        setKey: sets[slotKey <= '4' ? 0 : 1],
        slotKey,
        rarity: 'S',
        mainStatKey,
        // Uneven rolls, so that no two builds are equal.
        substats: substats
          .filter((key) => key !== mainStatKey)
          .slice(0, 4)
          .map((key, j) => ({
            key,
            upgrades: 1 + ((Number(slotKey) * (i + 2) + j) % 3),
          })),
        level: 15,
        location: '',
        lock: false,
        trash: false,
      }
    })
  const discsBySlot = {
    '1': discsOf('1'),
    '2': discsOf('2'),
    '3': discsOf('3'),
    '4': discsOf('4'),
    '5': discsOf('5'),
    '6': discsOf('6'),
  }
  const allBuilds = allDiscSlotKeys.reduce<ICachedDisc[][]>(
    (builds, slot) =>
      builds.flatMap((build) =>
        discsBySlot[slot].map((disc) => [...build, disc])
      ),
    [[]]
  )
  return { discsBySlot, allBuilds }
}
