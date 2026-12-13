import {
  allDiscMainStatKeys,
  allDiscRarityKeys,
  allDiscSlotKeys,
  allDiscSubStatKeys,
  allSpecialtyKeys,
  coreByLevel,
  discMaxLevel,
  discSlotToMainStatKeys,
  discSubstatRollData,
  skillByLevel,
} from '@genshin-optimizer/zzz/consts'
import type { LiveSnapshot } from '@genshin-optimizer/zzz/db'
import { z } from 'zod'

// Strictly reject invalid data. The manual import schemas sanitize it instead.
// Source and synthetic fixtures: https://github.com/hiranaka99/ZZZ-Fetcher/tree/0cc4715/contracts/live-import/v1
export const origins = z.enum([
  'http://localhost:4200',
  'http://localhost:4300',
])
const text = z.string().regex(/\S/)
const key = z.string().regex(/^\S(.*\S)?$/)
const location = z.union([z.literal(''), key])
const seq = z.int().positive()
const version = { protocolVersion: z.literal(1) }
const run = { ...version, runId: text }
const capture = { ...run, captureSession: seq }
const verified = z
  .strictObject({
    status: z.literal('verified'),
    id: z.string().regex(/^[^:\s][^:]*:[1-9][0-9]*$/),
    region: text,
    uid: seq.max(4294967295),
  })
  .refine((a) => a.id === `${a.region}:${a.uid}`)
const unverifiable = z.strictObject({
  status: z.literal('unverifiable'),
  reason: z.enum([
    'missing_account_uid',
    'fallback_login_command',
    'protocol_mismatch',
  ]),
  message: text,
})

const discId = z.string().regex(/^disc:[1-9][0-9]*$/)
const wengineId = z.string().regex(/^wengine:[1-9][0-9]*$/)
const lock = z.boolean().optional()
const disc = z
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
      total <= low + 1 &&
      new Set(substats.map((s) => s.key)).size === substats.length &&
      substats.every(
        (s) =>
          s.key !== mainStatKey &&
          s.upgrades <= (substats.length < 4 ? 1 : rolls.numUpgrades + 1)
      )
    )
  })

const level = seq.max(60)
const milestone = z.int().min(0).max(5)
function matchesLevel(level: number, rank: number) {
  return rank * 10 <= level && level <= rank * 10 + 10
}
const wengine = z
  .strictObject({
    id: wengineId,
    key,
    level,
    modification: milestone,
    phase: seq.max(5),
    location,
    lock,
  })
  .refine((w) => matchesLevel(w.level, w.modification))
const skill = seq.max(12)
const rank = z.int().min(0).max(6)
const agent = z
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
      Math.max(a.basic, a.special, a.dodge, a.chain, a.assist) <=
        skillByLevel(a.level)
  )

function unique(ids: string[]) {
  return new Set(ids).size === ids.length
}
function uniqueEquipment({
  discs,
  wengines,
}: Pick<LiveSnapshot, 'discs' | 'wengines'>) {
  return (
    unique(
      discs.filter((d) => d.location).map((d) => `${d.location}:${d.slotKey}`)
    ) && unique(wengines.filter((w) => w.location).map((w) => w.location))
  )
}
export function validInventory(snapshot: LiveSnapshot) {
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
const inventory = { ...capture, seq, account: verified }
const snapshot = z
  .strictObject({
    ...inventory,
    type: z.literal('snapshot'),
    discs: z.array(disc),
    wengines: z.array(wengine),
    agents: z.array(agent),
  })
  .refine(validInventory)

function section<T extends z.ZodType<{ id: string }>>(
  item: T,
  id: z.ZodString
) {
  return z
    .strictObject({
      upsert: z.array(item).optional(),
      remove: z.array(id).optional(),
    })
    .refine(({ upsert = [], remove = [] }) =>
      unique([...upsert.map((i) => i.id), ...remove])
    )
    .optional()
}
const delta = z
  .strictObject({
    ...inventory,
    type: z.literal('delta'),
    baseSeq: seq,
    discs: section(disc, discId),
    wengines: section(wengine, wengineId),
    agents: section(agent, key),
  })
  .refine(
    (d) =>
      d.seq === d.baseSeq + 1 &&
      [d.discs, d.wengines, d.agents].some(
        (s) => s?.upsert?.length || s?.remove?.length
      ) &&
      uniqueEquipment({
        discs: d.discs?.upsert ?? [],
        wengines: d.wengines?.upsert ?? [],
      })
  )
export type LiveDelta = z.infer<typeof delta>

const status = {
  ...capture,
  type: z.literal('status'),
  message: text.optional(),
  requiresNewLogin: z.literal(false).optional(),
}
const lease = {
  ...run,
  type: z.literal('lease'),
  activeOrigin: origins,
  activeClientId: text,
}
const serverMessage = z.discriminatedUnion('type', [
  z.strictObject({
    ...run,
    type: z.literal('hello'),
    clientId: text,
    serverName: text,
    serverVersion: text,
    gameVersion: text,
    optimizerVersion: text,
  }),
  z.discriminatedUnion('role', [
    z.strictObject({ ...lease, role: z.literal('active') }),
    z
      .strictObject({ ...lease, role: z.literal('standby') })
      .partial({ activeOrigin: true, activeClientId: true })
      .refine((l) => !!l.activeOrigin === !!l.activeClientId),
  ]),
  z.discriminatedUnion('state', [
    z.strictObject({
      ...status,
      state: z.literal('waiting_for_login'),
      captureSession: z.literal(0),
    }),
    z.strictObject({
      ...status,
      state: z.literal('capturing_initial_inventory'),
      account: verified.optional(),
    }),
    z.strictObject({
      ...status,
      state: z.literal('ready'),
      account: verified,
      latestSeq: seq,
    }),
    z.strictObject({
      ...status,
      state: z.literal('unverifiable_account'),
      account: unverifiable,
      requiresNewLogin: z.boolean().optional(),
    }),
    z.strictObject({
      ...status,
      state: z.literal('out_of_date'),
      account: z.union([verified, unverifiable]).optional(),
      latestSeq: seq.optional(),
      reason: z.enum([
        'packet_loss',
        'incomplete_initial_inventory',
        'decode_error',
        'capture_interrupted',
      ]),
      message: text,
      requiresNewLogin: z.literal(true),
    }),
  ]),
  snapshot,
  delta,
  z.strictObject({ ...version, type: z.literal('pong'), id: text.optional() }),
  z
    .strictObject({
      ...version,
      type: z.literal('error'),
      message: text,
      fatal: z.boolean(),
      code: z.enum([
        'incompatible_version',
        'invalid_message',
        'not_active_tab',
        'resync_unavailable',
        'internal_error',
      ]),
      closeCode: z.literal([1000, 1001, 1003, 4000, 4001]).optional(),
    })
    .refine((e) => e.fatal || e.closeCode === undefined),
])
type ServerMessage = z.infer<typeof serverMessage>
export type CaptureStatus = Extract<ServerMessage, { type: 'status' }>

// Use the protocol's close codes for failed frames.
export function decodeFrame(data: unknown): ServerMessage | 1003 | 4000 | 4001 {
  if (typeof data !== 'string') return 1003
  let raw: unknown
  try {
    raw = JSON.parse(data)
  } catch {
    return 4001
  }
  if (
    raw &&
    typeof raw === 'object' &&
    'protocolVersion' in raw &&
    Number.isInteger(raw.protocolVersion) &&
    raw.protocolVersion !== 1
  )
    return 4000
  return serverMessage.safeParse(raw).data ?? 4001
}
