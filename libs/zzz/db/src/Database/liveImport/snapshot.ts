import {
  allCharacterKeys,
  allDiscMainStatKeys,
  allDiscRarityKeys,
  allDiscSetKeys,
  allDiscSlotKeys,
  allDiscSubStatKeys,
  allLocationKeys,
  allMilestoneKeys,
  allPhaseKeys,
  allWengineKeys,
  coreByLevel,
  discMaxLevel,
  discSlotToMainStatKeys,
  discSubstatRollData,
  milestoneMaxLevel,
  skillByLevel,
} from '@genshin-optimizer/zzz/consts'
import { getCharStat } from '@genshin-optimizer/zzz/stats'
import { skillKeys } from '@genshin-optimizer/zzz/zood'
import { z } from 'zod'

// ZZZ-Fetcher 0cc4715, docs/live-import-contract.md §§3–5.
// File schemas intentionally repair malformed values. Live updates cannot
// silently repair or skip a row because absence authorizes deletion.
const positive = z.int().positive()
const gear = { location: z.enum(allLocationKeys), lock: z.boolean().optional() }
const disc = z
  .strictObject({
    ...gear,
    id: z.string().regex(/^disc:[1-9]\d*$/),
    setKey: z.enum(allDiscSetKeys),
    slotKey: z.enum(allDiscSlotKeys),
    mainStatKey: z.enum(allDiscMainStatKeys),
    rarity: z.enum(allDiscRarityKeys),
    level: z.int().nonnegative(),
    trash: z.boolean().optional(),
    substats: z
      .array(
        z.strictObject({ key: z.enum(allDiscSubStatKeys), upgrades: positive })
      )
      .max(4),
  })
  .refine(({ level, rarity, slotKey, mainStatKey, substats }) => {
    const { low, high, numUpgrades } = discSubstatRollData[rarity]
    const rolls = Math.floor(level / 3)
    const total = substats.reduce((sum, s) => sum + s.upgrades, 0)
    return (
      level <= discMaxLevel[rarity] &&
      discSlotToMainStatKeys[slotKey].includes(mainStatKey) &&
      new Set(substats.map((s) => s.key)).size === substats.length &&
      substats.every(
        (s) =>
          s.key !== mainStatKey &&
          s.upgrades <= (substats.length < 4 ? 1 : numUpgrades + 1)
      ) &&
      total >= low + rolls &&
      total <= high + rolls
    )
  })
function validLevel(level: number, milestone: number) {
  return (
    level >= (milestoneMaxLevel[milestone - 1] ?? 1) &&
    level <= milestoneMaxLevel[milestone]
  )
}
const wengine = z
  .strictObject({
    ...gear,
    id: z.string().regex(/^wengine:[1-9]\d*$/),
    key: z.enum(allWengineKeys),
    level: positive,
    modification: z.literal(allMilestoneKeys),
    phase: z.literal(allPhaseKeys),
  })
  .refine((w) => validLevel(w.level, w.modification))
const agent = z
  .strictObject({
    id: z.string(),
    key: z.enum(allCharacterKeys),
    specialty: z.string(),
    level: positive,
    promotion: z.literal(allMilestoneKeys),
    mindscape: z.int().min(0).max(6),
    core: z.int().nonnegative(),
    basic: positive,
    special: positive,
    dodge: positive,
    chain: positive,
    assist: positive,
    potential: z.int().min(0).max(6).optional(),
  })
  .refine(
    (a) =>
      a.id === a.key &&
      getCharStat(a.key)?.specialty === a.specialty &&
      validLevel(a.level, a.promotion) &&
      a.core <= coreByLevel(a.level) &&
      skillKeys.every((key) => a[key] <= skillByLevel(a.level))
  )
export const snapshotSchema = z
  .strictObject({
    type: z.literal('snapshot'),
    protocolVersion: z.literal(1),
    runId: z.string().regex(/\S/),
    captureSession: positive,
    seq: positive,
    account: z
      .strictObject({
        status: z.literal('verified'),
        id: z.string(),
        region: z.string().regex(/^[^:\s][^:]*$/),
        uid: positive.max(4294967295),
      })
      .refine((a) => a.id === `${a.region}:${a.uid}`),
    agents: z.array(agent),
    discs: z.array(disc),
    wengines: z.array(wengine),
  })
  .refine(({ agents, discs, wengines }) => {
    const owners = new Set(agents.map((a) => a.key))
    const ids = new Set<string>()
    const slots = new Set<string>()
    for (const item of [...discs, ...wengines]) {
      if (ids.has(item.id)) return false
      ids.add(item.id)
      if (!item.location) continue
      const slot = `${item.location}:${'slotKey' in item ? item.slotKey : 'wengine'}`
      if (!owners.has(item.location) || slots.has(slot)) return false
      slots.add(slot)
    }
    return owners.size === agents.length
  })
export type Inventory = z.infer<typeof snapshotSchema>
