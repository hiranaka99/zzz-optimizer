import {
  type allDiscMainStatKeys,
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
const keyPattern = /^\S(.*\S)?$/
export const agentId = z.string().regex(keyPattern)
const seq = z.int().positive()
const verified = z
  .strictObject({
    status: z.literal('verified'),
    id: z.string().regex(/^[^:\s][^:]*:[1-9][0-9]*$/),
    region: text,
    uid: seq.max(4294967295),
  })
  .refine((a) => a.id === `${a.region}:${a.uid}`)

const discPattern = /^disc:[1-9][0-9]*$/
const enginePattern = /^wengine:[1-9][0-9]*$/
export const discId = z.string().regex(discPattern)
export const wengineId = z.string().regex(enginePattern)

export type LiveSubstat = {
  key: (typeof allDiscSubStatKeys)[number]
  upgrades: number
}
export type LiveDisc = {
  id: string
  setKey: string
  slotKey: (typeof allDiscSlotKeys)[number]
  level: number
  rarity: (typeof allDiscRarityKeys)[number]
  mainStatKey: (typeof allDiscMainStatKeys)[number]
  location: string
  substats: LiveSubstat[]
  lock?: boolean | undefined
  trash?: boolean | undefined
}
export type LiveWengine = {
  id: string
  key: string
  level: number
  modification: (typeof allMilestoneKeys)[number]
  phase: (typeof allPhaseKeys)[number]
  location: string
  lock?: boolean | undefined
}
export type LiveAgent = Record<(typeof skillKeys)[number], number> & {
  id: string
  key: string
  specialty: (typeof allSpecialtyKeys)[number]
  level: number
  promotion: (typeof allMilestoneKeys)[number]
  mindscape: number
  core: number
  potential?: number | undefined
}

function fields<T extends object>(keys: (keyof T)[]) {
  const allowed = new Set<string>(keys as string[])
  return (value: unknown): value is Partial<T> => {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      return false
    for (const key in value) if (!allowed.has(key)) return false
    return true
  }
}
function integer(value: unknown, min: number, max: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
  )
}
function key(value: unknown) {
  return typeof value === 'string' && keyPattern.test(value)
}
function flag(value: unknown) {
  return value === undefined || typeof value === 'boolean'
}
const discFields = fields<LiveDisc>([
  'id',
  'setKey',
  'slotKey',
  'level',
  'rarity',
  'mainStatKey',
  'location',
  'substats',
  'lock',
  'trash',
])
const statFields = fields<LiveSubstat>(['key', 'upgrades'])
function validDisc(value: unknown): value is LiveDisc {
  if (!discFields(value)) return false
  const {
    id,
    setKey,
    slotKey,
    rarity,
    level,
    mainStatKey,
    location,
    substats,
    lock,
    trash,
  } = value
  if (
    typeof id !== 'string' ||
    !discPattern.test(id) ||
    !key(setKey) ||
    !slotKey ||
    !allDiscSlotKeys.includes(slotKey) ||
    !rarity ||
    !allDiscRarityKeys.includes(rarity) ||
    !integer(level, 0, discMaxLevel[rarity]) ||
    !mainStatKey ||
    !discSlotToMainStatKeys[slotKey].includes(mainStatKey) ||
    (location !== '' && !key(location)) ||
    !flag(lock) ||
    !flag(trash) ||
    !Array.isArray(substats) ||
    !substats.length ||
    substats.length > 4
  )
    return false
  const rolls = discSubstatRollData[rarity]
  const added = Math.floor(level / 3)
  const low = rolls.low + added
  if (substats.length < Math.min(low, 4)) return false
  const max = substats.length < 4 ? 1 : Math.min(6, rolls.numUpgrades + 1)
  let total = 0
  for (let i = 0; i < substats.length; i++) {
    const stat = substats[i]
    if (
      !statFields(stat) ||
      !stat.key ||
      !allDiscSubStatKeys.includes(stat.key) ||
      stat.key === mainStatKey ||
      !integer(stat.upgrades, 1, max)
    )
      return false
    for (let j = 0; j < i; j++) if (substats[j].key === stat.key) return false
    total += stat.upgrades
  }
  return total >= low && total <= rolls.high + added
}
function matchesLevel(
  level: unknown,
  rank: LiveAgent['promotion'] | undefined
): level is number {
  return (
    rank !== undefined &&
    allMilestoneKeys.includes(rank) &&
    integer(level, 1, 60) &&
    level >= (milestoneMaxLevel[rank - 1] ?? 1) &&
    level <= milestoneMaxLevel[rank]
  )
}
const engineFields = fields<LiveWengine>([
  'id',
  'key',
  'level',
  'modification',
  'phase',
  'location',
  'lock',
])
function validWengine(value: unknown): value is LiveWengine {
  return (
    engineFields(value) &&
    typeof value.id === 'string' &&
    enginePattern.test(value.id) &&
    key(value.key) &&
    matchesLevel(value.level, value.modification) &&
    value.phase !== undefined &&
    allPhaseKeys.includes(value.phase) &&
    (value.location === '' || key(value.location)) &&
    flag(value.lock)
  )
}
const agentFields = fields<LiveAgent>([
  'id',
  'key',
  'specialty',
  'level',
  'promotion',
  'mindscape',
  'core',
  ...skillKeys,
  'potential',
])
function validAgent(value: unknown): value is LiveAgent {
  if (
    !agentFields(value) ||
    !key(value.key) ||
    value.id !== value.key ||
    !value.specialty ||
    !allSpecialtyKeys.includes(value.specialty) ||
    !matchesLevel(value.level, value.promotion) ||
    !integer(value.mindscape, 0, 6) ||
    !integer(value.core, 0, Math.min(6, coreByLevel(value.level))) ||
    (value.potential !== undefined && !integer(value.potential, 0, 6))
  )
    return false
  const max = Math.min(12, skillByLevel(value.level))
  for (const skill of skillKeys)
    if (!integer(value[skill], 1, max)) return false
  return true
}

// Validate each section in one pass without a Zod object parser per row or
// substat. Own the parsed rows so callers can still edit their input.
function section<T extends object>(
  valid: (item: unknown) => item is T,
  copy: (item: T) => T
) {
  return z
    .custom<T[]>((items) => {
      if (!Array.isArray(items)) return false
      for (const item of items) if (!valid(item)) return false
      return true
    })
    .transform((items) => items.map(copy))
}
function copyDisc(item: LiveDisc) {
  return { ...item, substats: item.substats.map((s) => ({ ...s })) }
}
export const liveDisc = z.custom<LiveDisc>(validDisc).transform(copyDisc)
export const liveAgent = z
  .custom<LiveAgent>(validAgent)
  .transform((a) => ({ ...a }))
export const liveWengine = z
  .custom<LiveWengine>(validWengine)
  .transform((w) => ({ ...w }))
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
    discs: section(validDisc, copyDisc),
    wengines: section(validWengine, (w) => ({ ...w })),
    agents: section(validAgent, (a) => ({ ...a })),
  })
  .refine(validInventory)
export type LiveSnapshot = z.infer<typeof liveSnapshot>
