import { deepFreeze } from '@genshin-optimizer/common/util'
import {
  allCharacterKeys,
  allDiscSetKeys,
  allLocationKeys,
  allWengineKeys,
  type CharacterKey,
  type DiscSetKey,
  type LocationKey,
  type WengineKey,
} from '@genshin-optimizer/zzz/consts'
import { getCharacterMeta } from '@genshin-optimizer/zzz/stats/character-meta'
import { z } from 'zod'
import {
  type LiveSnapshot,
  liveAgent,
  liveDisc,
  liveSnapshot,
  liveWengine,
  uniqueEquipment,
  validInventory,
} from '../../lib/liveImport/schema'

// Fetcher can know catalog entries that this version cannot yet import.
// Keep the shared wire checks, then resolve keys against the local catalog.
type Rows = Pick<LiveSnapshot, 'agents' | 'discs' | 'wengines'>
export type Inventory = Omit<LiveSnapshot, keyof Rows> & {
  agents: (Rows['agents'][number] & { key: CharacterKey })[]
  discs: (Rows['discs'][number] & {
    setKey: DiscSetKey
    location: LocationKey
  })[]
  wengines: (Rows['wengines'][number] & {
    key: WengineKey
    location: LocationKey
  })[]
}
const locations = new Set<string>(allLocationKeys)
const agents = new Set<string>(allCharacterKeys)
const sets = new Set<string>(allDiscSetKeys)
const engines = new Set<string>(allWengineKeys)
function known({ agents: rows, discs, wengines }: Rows) {
  return (
    rows.every(
      ({ key, specialty }) =>
        agents.has(key) &&
        getCharacterMeta(key as CharacterKey)?.specialty === specialty
    ) &&
    discs.every(
      ({ location, setKey }) => locations.has(location) && sets.has(setKey)
    ) &&
    wengines.every(
      ({ location, key }) => locations.has(location) && engines.has(key)
    )
  )
}

// Only immutable parser outputs can bypass wire validation. A valid wire
// snapshot can still be incompatible with the local catalog until a later delta.
const validated = new WeakMap<object, boolean>()
export const validatedSnapshot = liveSnapshot.transform((snapshot) => {
  validated.set(snapshot, known(snapshot))
  return deepFreeze(snapshot)
})
export function inventory(input: unknown) {
  const snapshot =
    input && typeof input === 'object' && validated.has(input)
      ? input
      : validatedSnapshot.safeParse(input).data
  return snapshot && validated.get(snapshot)
    ? (snapshot as Inventory)
    : undefined
}

const { protocolVersion, runId, captureSession, seq, account } =
  liveSnapshot.shape
const { id: discId } = liveDisc.shape
const { id: wengineId } = liveWengine.shape
const { id: key } = liveAgent.shape

function section<T extends z.ZodType<{ id: string }>>(
  item: T,
  id: z.ZodString
) {
  return z
    .strictObject({
      upsert: z.array(item).optional(),
      remove: z.array(id).optional(),
    })
    .refine(
      ({ upsert = [], remove = [] }) =>
        new Set([...upsert.map((i) => i.id), ...remove]).size ===
        upsert.length + remove.length
    )
    .optional()
}
const delta = z
  .strictObject({
    protocolVersion,
    runId,
    captureSession,
    seq,
    account,
    type: z.literal('delta'),
    baseSeq: seq,
    discs: section(liveDisc, discId),
    wengines: section(liveWengine, wengineId),
    agents: section(liveAgent, key),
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
type LiveDelta = z.infer<typeof delta>
export const validatedDelta = delta.transform((changes) => ({
  ...deepFreeze(changes, 6),
  fold: (snapshot: LiveSnapshot, previous?: ReadonlyMap<string, number>) =>
    applyDelta(snapshot, changes, previous),
}))

// Keep full values for review and paused slots. The linked database uses
// the sequence of each row to ignore optional fields it already consumed.
function applyDelta(
  snapshot: LiveSnapshot,
  delta: LiveDelta,
  previous?: ReadonlyMap<string, number>
) {
  if (
    !validated.has(snapshot) ||
    snapshot.seq !== delta.baseSeq ||
    snapshot.runId !== delta.runId ||
    snapshot.captureSession !== delta.captureSession ||
    snapshot.account.id !== delta.account.id
  )
    return
  const receivedAt = new Map(previous)
  function fold<T extends { id: string }>(
    items: T[],
    changes?: { upsert?: T[] | undefined; remove?: string[] | undefined }
  ) {
    if (!previous)
      for (const item of items) receivedAt.set(item.id, snapshot.seq)
    if (!changes) return items
    const byId = new Map(items.map((item) => [item.id, item]))
    for (const id of changes.remove ?? []) {
      byId.delete(id)
      receivedAt.delete(id)
    }
    for (const item of changes.upsert ?? []) {
      byId.set(item.id, item)
      receivedAt.set(item.id, delta.seq)
    }
    const result = Array.from(byId.values())
    Object.freeze(result)
    return result
  }
  const next = {
    ...snapshot,
    seq: delta.seq,
    discs: fold(snapshot.discs, delta.discs),
    wengines: fold(snapshot.wengines, delta.wengines),
    agents: fold(snapshot.agents, delta.agents),
  }
  if (!validInventory(next)) return
  validated.set(
    next,
    known(
      validated.get(snapshot)
        ? {
            agents: delta.agents?.upsert ?? [],
            discs: delta.discs?.upsert ?? [],
            wengines: delta.wengines?.upsert ?? [],
          }
        : next
    )
  )
  return { snapshot: Object.freeze(next), receivedAt }
}
