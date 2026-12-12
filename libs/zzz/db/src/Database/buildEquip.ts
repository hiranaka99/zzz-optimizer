import { SandboxStorage } from '@genshin-optimizer/common/database'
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
import { ZzzDatabase } from './Database'
import type { GeneratedBuild } from './DataManagers'

type Equipment = ICachedDisc | ICachedWengine
type Slot = DiscSlotKey | 'wengine'

function occupant(character: ICachedCharacter | undefined, slot: Slot) {
  return slot === 'wengine'
    ? character?.equippedWengine
    : character?.equippedDiscs[slot]
}

// Each slot swaps the requested item with the agent's current item. A missing
// occupant leaves the other agent's slot empty. An empty location is inventory.
export type BuildEquipPlan = {
  agent: CharacterKey
  build: GeneratedBuild
  items: Equipment[]
  slots: { incoming: Equipment; displaced?: Equipment }[]
}

export function planBuildEquip(
  db: ZzzDatabase,
  agent: CharacterKey,
  build: GeneratedBuild
): BuildEquipPlan | undefined {
  const character = db.chars.get(agent)
  if (!character) return
  const slots: BuildEquipPlan['slots'] = []
  const items: Equipment[] = []
  for (const slot of [...allDiscSlotKeys, 'wengine'] as const) {
    const manager = slot === 'wengine' ? db.wengines : db.discs
    const incoming = manager.get(
      slot === 'wengine' ? build.wengineId : build.discIds[slot]
    )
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
    if (incoming !== displaced) slots.push({ incoming, displaced })
  }
  return { agent, build, slots, items }
}

export type BuildEquipChange = {
  agent: CharacterKey
  before: BuildEquipPlan['slots']
  after: BuildEquipPlan['slots']
}

export function applyBuildEquip(
  db: ZzzDatabase,
  plan: BuildEquipPlan
): BuildEquipChange | 'conflict' | 'failed' {
  // Frozen records also catch same-ID edits, including to a displaced item.
  const current = planBuildEquip(db, plan.agent, plan.build)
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
  const after = commitSwaps(db, swaps, plan.items)
  return typeof after === 'string'
    ? after
    : { agent: plan.agent, before: plan.slots, after }
}

type Swap = BuildEquipPlan['slots'][number] & {
  destination: Equipment['location']
}

// Keep current item data (e.g. locks) when only the assignment is reversed.
function assignedItem(db: ZzzDatabase, recorded: Equipment) {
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

export function undoBuildEquip(db: ZzzDatabase, change: BuildEquipChange) {
  const swaps: Swap[] = []
  for (const [i, after] of change.after.entries()) {
    const originalOwner = change.before[i].incoming.location
    const incoming = assignedItem(db, after.incoming)
    const displaced = after.displaced && assignedItem(db, after.displaced)
    if (!incoming || (after.displaced && !displaced)) return 'conflict'
    const slot = 'slotKey' in incoming ? incoming.slotKey : 'wengine'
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
  checked: Equipment[] = []
): BuildEquipChange['after'] | 'conflict' | 'failed' {
  // Run the real swap logic against immutable records in isolation. Nothing
  // observes a half-equipped character, even if the last item cannot be saved.
  const staged = new ZzzDatabase(db.dbIndex, new SandboxStorage())
  staged.chars.copyFrom(db.chars)
  staged.discs.copyFrom(db.discs)
  staged.wengines.copyFrom(db.wengines)
  staged.dbMeta.data = db.dbMeta.get()
  staged.dbMeta.saveStorage()
  const valid = staged.dbMeta.batchEdits(() => {
    for (const { incoming, destination } of slots) {
      const manager = 'slotKey' in incoming ? staged.discs : staged.wengines
      if (!manager.set(incoming.id, { location: destination })) return false
    }
    return true
  })
  if (!valid) return 'failed'

  const after = slots.map(({ incoming, displaced }) => {
    const manager = 'slotKey' in incoming ? staged.discs : staged.wengines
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
  const failure = saveEquipment(db, staged, checked, items)
  if (failure) return failure

  db.chars.copyFrom(staged.chars)
  db.discs.copyFrom(staged.discs)
  db.wengines.copyFrom(staged.wengines)
  db.dbMeta.publishSavedEdit(staged.dbMeta.get(), () => {
    for (const owner of owners) db.chars.triggerCharacter(owner, 'update')
    for (const item of items) {
      const manager = 'slotKey' in item ? db.discs : db.wengines
      manager.trigger(item.id, 'update', manager.get(item.id))
    }
  })
  return after
}

function saveEquipment(
  db: ZzzDatabase,
  staged: ZzzDatabase,
  checked: Equipment[],
  items: Equipment[]
) {
  const meta = db.dbMeta.toStorageKey()
  const keys = [...items.map((item) => item.id), meta]
  const saved = new Map<string, string>()
  const written: string[] = []
  try {
    // Hydration and writes use the same canonical deCache serialization.
    // Check backing storage too, in case another page saved newer equipment.
    for (const item of new Set([...checked, ...items])) {
      const raw = db.storage.getString(item.id)
      const record =
        'slotKey' in item ? db.discs.deCache(item) : db.wengines.deCache(item)
      if (raw !== JSON.stringify(record)) return 'conflict'
      saved.set(item.id, raw)
    }
    const raw = db.storage.getString(meta)
    if (raw !== JSON.stringify(db.dbMeta.get())) return 'conflict'
    saved.set(meta, raw)
    for (const key of keys) {
      db.storage.set(key, staged.storage.get(key))
      written.push(key)
    }
    return undefined
  } catch {
    // Restore in reverse write order so a quota failure can release space first.
    for (const key of written.reverse())
      db.storage.setString(key, saved.get(key)!)
    return 'failed'
  }
}
