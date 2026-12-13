import {
  allDiscMainStatKeys,
  allDiscRarityKeys,
  allDiscSlotKeys,
  allDiscSubStatKeys,
  allMilestoneKeys,
  allPhaseKeys,
  allSpecialtyKeys,
  coreByLevel,
  discMaxLevel,
  discSlotToMainStatKeys,
  discSubstatRollData,
  milestoneMaxLevel,
  skillByLevel,
} from '@genshin-optimizer/zzz/consts'
import { skillKeys } from '@genshin-optimizer/zzz/zood'
import { z } from 'zod'

// Strictly reject invalid data. The manual import schemas sanitize it instead.
// Source and synthetic fixtures: https://github.com/hiranaka99/ZZZ-Fetcher/tree/0cc4715/contracts/live-import/v1
const text = z.string().regex(/\S/)
const key = z.string().regex(/^\S(.*\S)?$/)
const location = z.union([z.literal(''), key])
const seq = z.int().positive()
const verified = z
  .strictObject({
    status: z.literal('verified'),
    id: z.string().regex(/^[^:\s][^:]*:[1-9][0-9]*$/),
    region: text,
    uid: seq.max(4294967295),
  })
  .refine((a) => a.id === `${a.region}:${a.uid}`)

const discId = z.string().regex(/^disc:[1-9][0-9]*$/)
const wengineId = z.string().regex(/^wengine:[1-9][0-9]*$/)
const lock = z.boolean().optional()
export const liveDisc = z
  .strictObject({
    id: discId,
    setKey: key,
    slotKey: z.enum(allDiscSlotKeys),
    level: z.int().nonnegative(),
    rarity: z.enum(allDiscRarityKeys),
    mainStatKey: z.enum(allDiscMainStatKeys),
    location,
    substats: z
      .array(
        z.strictObject({
          key: z.enum(allDiscSubStatKeys),
          upgrades: seq.max(6),
        })
      )
      .min(1)
      .max(4),
    lock,
    trash: z.boolean().optional(),
  })
  .refine(({ level, rarity, slotKey, mainStatKey, substats }) => {
    const rolls = discSubstatRollData[rarity]
    const low = rolls.low + Math.floor(level / 3)
    const total = substats.reduce((sum, s) => sum + s.upgrades, 0)
    return (
      level <= discMaxLevel[rarity] &&
      discSlotToMainStatKeys[slotKey].includes(mainStatKey) &&
      substats.length >= Math.min(low, 4) &&
      total >= low &&
      total <= rolls.high + Math.floor(level / 3) &&
      new Set(substats.map((s) => s.key)).size === substats.length &&
      substats.every(
        (s) =>
          s.key !== mainStatKey &&
          s.upgrades <= (substats.length < 4 ? 1 : rolls.numUpgrades + 1)
      )
    )
  })

const level = seq.max(60)
const milestone = z.literal(allMilestoneKeys)
function matchesLevel(level: number, rank: number) {
  return (
    level >= (milestoneMaxLevel[rank - 1] ?? 1) &&
    level <= milestoneMaxLevel[rank]
  )
}
export const liveWengine = z
  .strictObject({
    id: wengineId,
    key,
    level,
    modification: milestone,
    phase: z.literal(allPhaseKeys),
    location,
    lock,
  })
  .refine((w) => matchesLevel(w.level, w.modification))
const skill = seq.max(12)
const rank = z.int().min(0).max(6)
export const liveAgent = z
  .strictObject({
    id: key,
    key,
    specialty: z.enum(allSpecialtyKeys),
    level,
    promotion: milestone,
    mindscape: rank,
    core: rank,
    basic: skill,
    special: skill,
    dodge: skill,
    chain: skill,
    assist: skill,
    potential: rank.optional(),
  })
  .refine(
    (a) =>
      a.id === a.key &&
      matchesLevel(a.level, a.promotion) &&
      a.core <= coreByLevel(a.level) &&
      skillKeys.every((key) => a[key] <= skillByLevel(a.level))
  )

export type LiveDisc = z.infer<typeof liveDisc>
export type LiveSubstat = LiveDisc['substats'][number]
export type LiveWengine = z.infer<typeof liveWengine>
export type LiveAgent = z.infer<typeof liveAgent>
export type VerifiedAccount = z.infer<typeof verified>
type LiveItems = {
  discs: LiveDisc[]
  wengines: LiveWengine[]
  agents: LiveAgent[]
}

function unique(ids: string[]) {
  return new Set(ids).size === ids.length
}
export function uniqueEquipment({
  discs,
  wengines,
}: Pick<LiveItems, 'discs' | 'wengines'>) {
  return (
    unique(
      discs.filter((d) => d.location).map((d) => `${d.location}:${d.slotKey}`)
    ) && unique(wengines.filter((w) => w.location).map((w) => w.location))
  )
}
export function validInventory(snapshot: LiveItems) {
  const agents = new Set(snapshot.agents.map((a) => a.key))
  return (
    agents.size === snapshot.agents.length &&
    uniqueEquipment(snapshot) &&
    [snapshot.discs, snapshot.wengines].every(
      (items) =>
        unique(items.map((item) => item.id)) &&
        items.every((i) => !i.location || agents.has(i.location))
    )
  )
}

export const liveSnapshot = z
  .strictObject({
    protocolVersion: z.literal(1),
    runId: text,
    captureSession: seq,
    seq,
    account: verified,
    type: z.literal('snapshot'),
    discs: z.array(liveDisc),
    wengines: z.array(liveWengine),
    agents: z.array(liveAgent),
  })
  .refine(validInventory)
export type LiveSnapshot = z.infer<typeof liveSnapshot>
