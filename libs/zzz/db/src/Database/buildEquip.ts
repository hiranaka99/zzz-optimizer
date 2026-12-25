import { objKeyMap } from '@genshin-optimizer/common/util'
import {
  allDiscSlotKeys,
  type CharacterKey,
  type DiscSlotKey,
} from '@genshin-optimizer/zzz/consts'
import type {
  ICachedCharacter,
  ICachedDisc,
  ICachedWengine,
} from '../Interfaces'
import type { ZzzDatabase } from './Database'
import type { BeforeCopyChange, BuildGear } from './DataManagers'

export type Equipment = ICachedDisc | ICachedWengine
type Slot = DiscSlotKey | 'wengine'

export type { Slot as GearSlot }

export const isDisc = (item: Equipment): item is ICachedDisc =>
  'slotKey' in item

function equipmentManager(db: ZzzDatabase, item: Equipment) {
  return isDisc(item) ? db.discs : db.wengines
}

export const slotOf = (item: Equipment): Slot =>
  isDisc(item) ? item.slotKey : 'wengine'

export function occupant(character: ICachedCharacter | undefined, slot: Slot) {
  return slot === 'wengine'
    ? character?.equippedWengine
    : character?.equippedDiscs[slot]
}

// Each slot swaps the requested item with the agent's current item. A missing
// occupant leaves the other agent's slot empty. An empty location is inventory.
export type BuildEquipPlan = {
  agent: CharacterKey
  build: BuildGear
  allowEmptySlots: boolean
  items: Equipment[]
  slots: { incoming: Equipment; displaced?: Equipment | undefined }[]
  /** The build has nothing for these, so the agent's gear stays. */
  kept: Slot[]
  /** The slots that each affected agent ends up without gear in. */
  empty: Partial<Record<CharacterKey, Slot[]>>
}

function addSlot(
  slots: BuildEquipPlan['empty'],
  owner: CharacterKey,
  slot: Slot
) {
  slots[owner] = [...(slots[owner] ?? []), slot]
}

/**
 * A saved build may have empty slots, but not only those. Search results need
 * every piece. An ID without its piece is never an empty slot.
 */
export function planBuildEquip(
  db: ZzzDatabase,
  agent: CharacterKey,
  build: BuildGear,
  { allowEmptySlots = false } = {}
): BuildEquipPlan | undefined {
  const character = db.chars.get(agent)
  if (!character) return
  const slots: BuildEquipPlan['slots'] = []
  const items: Equipment[] = []
  const kept: Slot[] = []
  const empty: BuildEquipPlan['empty'] = {}
  for (const slot of [...allDiscSlotKeys, 'wengine'] as const) {
    const manager = slot === 'wengine' ? db.wengines : db.discs
    const id = slot === 'wengine' ? build.wengineId : build.discIds[slot]
    if (!id && allowEmptySlots) {
      kept.push(slot)
      if (!occupant(character, slot)) addSlot(empty, agent, slot)
      continue
    }
    const incoming = manager.get(id)
    if (!incoming || ('slotKey' in incoming && incoming.slotKey !== slot))
      return
    if (
      incoming.location &&
      occupant(db.chars.get(incoming.location), slot) !== incoming.id
    )
      return
    items.push(incoming)
    const oldId = occupant(character, slot)
    const displaced = manager.get(oldId)
    if (
      oldId &&
      (displaced?.location !== agent ||
        ('slotKey' in displaced && displaced.slotKey !== slot))
    )
      return
    if (incoming === displaced) continue
    slots.push({ incoming, displaced })
    if (incoming.location && !displaced) addSlot(empty, incoming.location, slot)
  }
  if (!items.length) return
  return { agent, build, allowEmptySlots, slots, items, kept, empty }
}

/**
 * How many pieces a plan takes from each other Agent, in the order of its slots.
 * Free pieces don't count. The plan's own Agent never gives any, as their worn
 * pieces need no swap.
 */
export function takenPieces({
  slots,
}: BuildEquipPlan): ReadonlyMap<CharacterKey, number> {
  const taken = new Map<CharacterKey, number>()
  for (const { incoming } of slots)
    if (incoming.location)
      taken.set(incoming.location, (taken.get(incoming.location) ?? 0) + 1)
  return taken
}

export type SwapProgress = {
  /** The piece as it was when the plan was made. */
  planned: Equipment
  /** As it is now, or was last planned if it is gone. */
  incoming: Equipment
  displaced?: Equipment | undefined
  state: 'left' | 'done' | 'gone'
}

/**
 * How far the player is with a plan that they carry out in the game. Unlike a
 * new plan, this still works once a piece of the build is gone. A new piece can
 * get the ID of a removed one, so `gameIds` has the game's ID of each planned
 * piece from when the plan was made.
 */
export function buildSwaps(
  db: ZzzDatabase,
  { agent, items, slots, kept }: BuildEquipPlan,
  gameIds: (string | undefined)[]
): Pick<BuildEquipPlan, 'empty'> & { swaps: SwapProgress[] } {
  const swaps: SwapProgress[] = []
  const empty: BuildEquipPlan['empty'] = {}
  const isEmpty = (owner: CharacterKey, slot: Slot) =>
    !occupant(db.chars.get(owner), slot)
  for (const slot of kept) if (isEmpty(agent, slot)) addSlot(empty, agent, slot)
  for (const [i, planned] of items.entries()) {
    const manager = equipmentManager(db, planned)
    const slot = slotOf(planned)
    const now =
      db.liveImport.gameId(planned.id) === gameIds[i]
        ? manager.get(planned.id)
        : undefined
    const done = now?.location === agent
    // The player can also take off a piece that was in place all along.
    if (done && !slots.some(({ incoming }) => incoming === planned)) continue
    swaps.push({
      planned,
      incoming: now ?? planned,
      displaced:
        now && !done
          ? manager.get(occupant(db.chars.get(agent), slot))
          : undefined,
      state: !now ? 'gone' : done ? 'done' : 'left',
    })
    // Whoever wears the piece now gets the agent's own in return, if any. A
    // first wearer that the piece has already left gets nothing.
    const owners = new Set([planned.location, now?.location])
    if (!now) owners.add(agent)
    for (const owner of owners)
      if (
        owner &&
        (owner !== agent || !now) &&
        isEmpty(owner === now?.location ? agent : owner, slot)
      )
        addSlot(empty, owner, slot)
  }
  return { swaps, empty }
}

export function wornGear(character: ICachedCharacter): BuildGear {
  const worn = (slot: Slot) => occupant(character, slot) || undefined
  return {
    discIds: objKeyMap(allDiscSlotKeys, worn),
    wengineId: worn('wengine'),
  }
}

export type BuildEquipChange = {
  agent: CharacterKey
  before: BuildEquipPlan['slots']
  after: BuildEquipPlan['slots']
  identities: ReadonlySet<symbol>
}

/** Also saves a Before copy of the gear worn, or changes nothing. */
export function applyBuildEquip(
  db: ZzzDatabase,
  plan: BuildEquipPlan
): BuildEquipChange | 'conflict' | 'failed' {
  // Frozen records also catch same-ID edits, including to a displaced item.
  const { agent, build, allowEmptySlots } = plan
  const current = planBuildEquip(db, agent, build, { allowEmptySlots })
  if (
    !current?.slots.length ||
    current.items.some((item, i) => item !== plan.items[i]) ||
    current.slots.length !== plan.slots.length ||
    current.slots.some(
      ({ incoming, displaced }, i) =>
        incoming !== plan.slots[i].incoming ||
        displaced !== plan.slots[i].displaced
    )
  )
    return 'conflict'
  const swaps = plan.slots.map((slot) => ({
    ...slot,
    destination: plan.agent,
  }))
  const copy = db.generatedBuildList.planBeforeCopy(
    plan.agent,
    wornGear(db.chars.get(plan.agent)!),
    plan.build
  )
  const after = commitSwaps(db, swaps, plan.items, copy)
  if (typeof after === 'string') return after
  const identities = new Set<symbol>()
  for (const { incoming, displaced } of after) {
    const manager = equipmentManager(db, incoming)
    identities.add(manager.identity(incoming.id))
    if (displaced) identities.add(manager.identity(displaced.id))
  }
  return { agent: plan.agent, before: plan.slots, after, identities }
}

type Swap = BuildEquipPlan['slots'][number] & {
  destination: Equipment['location']
}

// Keep current item data (e.g. locks) when only the assignment is reversed.
function assignedItem(
  db: ZzzDatabase,
  recorded: Equipment,
  identities: ReadonlySet<symbol>
) {
  if (!identities.has(equipmentManager(db, recorded).identity(recorded.id)))
    return
  if ('slotKey' in recorded) {
    const disc = db.discs.get(recorded.id)
    if (
      disc?.location === recorded.location &&
      disc.slotKey === recorded.slotKey &&
      disc.setKey === recorded.setKey
    )
      return disc
  } else {
    const engine = db.wengines.get(recorded.id)
    if (engine?.location === recorded.location && engine.key === recorded.key)
      return engine
  }
  return undefined
}

/**
 * Leaves the Before copy that the equip made. The agent wears that gear again,
 * so the next equip makes no other copy of it.
 */
export function undoBuildEquip(db: ZzzDatabase, change: BuildEquipChange) {
  const swaps: Swap[] = []
  for (const [i, after] of change.after.entries()) {
    const originalOwner = change.before[i].incoming.location
    const incoming = assignedItem(db, after.incoming, change.identities)
    const displaced =
      after.displaced && assignedItem(db, after.displaced, change.identities)
    if (!incoming || (after.displaced && !displaced)) return 'conflict'
    const slot = slotOf(incoming)
    if (
      occupant(db.chars.get(change.agent), slot) !== incoming.id ||
      (originalOwner &&
        occupant(db.chars.get(originalOwner), slot) !== (displaced?.id ?? ''))
    )
      return 'conflict'
    // Swapping the displaced piece back returns the other item to its owner
    // or inventory. For a previously empty slot, move the incoming item home.
    swaps.push(
      displaced
        ? {
            incoming: displaced,
            displaced: incoming,
            destination: change.agent,
          }
        : { incoming, destination: originalOwner }
    )
  }
  const result = commitSwaps(db, swaps)
  return typeof result === 'string' ? result : undefined
}

function commitSwaps(
  db: ZzzDatabase,
  slots: Swap[],
  checked: Equipment[] = [],
  copy?: BeforeCopyChange
): BuildEquipChange['after'] | 'conflict' | 'failed' {
  if (!db.canEditInventory()) return 'conflict'
  // Run the real swap logic against immutable records in isolation. Nothing
  // observes a half-equipped character, even if the last item cannot be saved.
  const staged = db.cloneForEquipment()
  const valid = staged.dbMeta.batchEdits(() => {
    for (const { incoming, destination } of slots) {
      const manager = equipmentManager(staged, incoming)
      if (!manager.set(incoming.id, { location: destination })) return false
    }
    return true
  })
  if (!valid) return 'failed'

  const after = slots.map(({ incoming, displaced }) => {
    const manager = equipmentManager(staged, incoming)
    return {
      incoming: manager.get(incoming.id)!,
      displaced: manager.get(displaced?.id),
    }
  })
  const owners = new Set<CharacterKey>()
  const items: Equipment[] = []
  for (const { incoming, displaced, destination } of slots) {
    if (destination) owners.add(destination)
    if (incoming.location) owners.add(incoming.location)
    if (displaced) items.push(displaced)
    items.push(incoming)
  }
  const failure = saveEquipment(db, staged, checked, items, copy)
  if (failure) return failure

  db.chars.copyFrom(staged.chars)
  db.discs.copyFrom(staged.discs)
  db.wengines.copyFrom(staged.wengines)
  db.dbMeta.publishSavedEdit(staged.dbMeta.get(), () => {
    for (const owner of owners) db.chars.triggerCharacter(owner, 'update')
    for (const item of items) {
      const manager = equipmentManager(db, item)
      manager.trigger(item.id, 'update', manager.get(item.id))
    }
    if (!copy) return
    db.generatedBuildList.publishSaved(copy.id, copy.list)
    for (const id of copy.removed) db.generatedBuildList.remove(id)
  })
  return after
}

function saveEquipment(
  db: ZzzDatabase,
  staged: ZzzDatabase,
  checked: Equipment[],
  items: Equipment[],
  copy: BeforeCopyChange | undefined
) {
  const { generatedBuildList: lists } = db
  const meta = db.dbMeta.toStorageKey()
  const saved = new Map<string, string>()
  const written: string[] = []
  try {
    // Hydration and writes use the same canonical deCache serialization.
    // Check backing storage too, in case another page saved newer equipment.
    for (const item of new Set([...checked, ...items])) {
      const raw = db.storage.getString(item.id)
      const record = equipmentManager(db, item).serializedValue(item.id)
      if (raw === undefined || raw !== record) return 'conflict'
      saved.set(item.id, raw)
    }
    if (copy) {
      // Another page may have named a copy that would be renewed or removed, or
      // saved a build under the ID of a new copy.
      for (const id of [copy.id, ...copy.removed]) {
        const list = lists.get(id)
        const raw = db.storage.getString(id)
        if (raw !== (list && lists.serialize(list))) return 'conflict'
        if (raw !== undefined) saved.set(id, raw)
      }
    }
    const raw = db.storage.getString(meta)
    if (raw !== JSON.stringify(db.dbMeta.get())) return 'conflict'
    saved.set(meta, raw)
    for (const item of items) {
      const value = equipmentManager(staged, item).serializedValue(item.id)!
      db.storage.setString(item.id, value)
      written.push(item.id)
    }
    if (copy) {
      db.storage.setString(copy.id, lists.serialize(copy.list))
      written.push(copy.id)
    }
    db.storage.set(meta, staged.dbMeta.get())
    return undefined
  } catch {
    // Restore in reverse write order so a quota failure can release space first.
    for (const key of written.reverse()) {
      const old = saved.get(key)
      if (old === undefined) db.storage.remove(key)
      else db.storage.setString(key, old)
    }
    return 'failed'
  }
}
