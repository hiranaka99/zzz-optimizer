import { deepFreeze } from '@genshin-optimizer/common/util'
import {
  allSkillKeys,
  type CharacterKey,
  type DiscSlotKey,
} from '@genshin-optimizer/zzz/consts'
import type { IDisc } from '@genshin-optimizer/zzz/schema'
import type { ICachedDisc } from '../../Interfaces'
import type { ZzzDatabase } from '../Database'
import { discStatsChanged } from '../DataManagers/DiscDataManager'
import { discGroup, sameGroup } from '../DataManagers/discMatching'
import { wengineStatsChanged } from '../DataManagers/WengineDataManager'
import { commitInventory } from './commit'
import type { IdPatch, Link } from './link'
import {
  deltaRows,
  type Inventory,
  inventory,
  type LiveDelta,
  unknownItems,
} from './snapshot'

export type LiveImportChoices = Readonly<Record<string, string | null>>
export type LiveImportMatch = {
  id: string
  candidates: string[]
  decision:
    | { kind: 'unresolved' }
    | { kind: 'separate' }
    | { kind: 'match'; localId: string }
}
export type LiveImportPreview = {
  mirror: boolean
  slot: ZzzDatabase['dbIndex']
  accountId: string
  ready: boolean
  agents: { key: CharacterKey; action: 'add' | 'update' | 'unchanged' }[]
  equipment: EquipmentChange[]
  discs: LiveImportMatch[]
  wengines: LiveImportMatch[]
  /** All initially ambiguous rows stay visible as choices are revised. */
  conflicts: Pick<LiveImportMatch, 'id' | 'candidates'>[]
}
type EquipmentChange = {
  agent: CharacterKey
  slot: DiscSlotKey | 'wengine'
  before?: { id: string; key: string }
  after?: { id: string; key: string }
}
function progression(db: ZzzDatabase, agent: Inventory['agents'][number]) {
  const local = db.chars.get(agent.key)
  if (!local) return 'add'
  const fields = [
    'level',
    'promotion',
    'mindscape',
    'core',
    'potential',
    ...allSkillKeys,
  ] as const
  return fields.some(
    (field) => agent[field] !== undefined && local[field] !== agent[field]
  )
    ? 'update'
    : 'unchanged'
}

function gearManager(db: ZzzDatabase, remote: string) {
  return remote.startsWith('disc:') ? db.discs : db.wengines
}

type Replaced = { remote: string; local: string }

// The game can give the ID of dismantled gear to a new piece. Those linked
// pieces are gone, so their mappings must not carry over to the new ones.
function takeReplaced(
  db: ZzzDatabase,
  { discs, wengines }: Pick<Inventory, 'discs' | 'wengines'>,
  prior: Record<string, string>
) {
  const replaced: Replaced[] = []
  function take(remote: string, same: boolean) {
    if (same) return
    replaced.push({ remote, local: prior[remote] })
    delete prior[remote]
  }
  for (const disc of discs) {
    const old = db.discs.get(prior[disc.id])
    if (old) take(disc.id, sameGroup(old, disc))
  }
  for (const engine of wengines) {
    const old = db.wengines.get(prior[engine.id])
    if (old) take(engine.id, old.key === engine.key)
  }
  return replaced
}

function compareId(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0
}

// Only needed when linking. After that, the game copy ID owns its local ID.
// Reserve exact copies before matching upgrades, so a phase 5 engine doesn't
// take the only phase 1 copy needed by a second, unchanged engine.
function autoMatch(
  db: ZzzDatabase,
  snapshot: Inventory,
  rows: LiveImportMatch[],
  protectedIds: Set<string>
) {
  const items = new Map(
    [...snapshot.discs, ...snapshot.wengines].map((item) => [item.id, item])
  )
  const ordered = [...rows].sort(
    (a, b) =>
      a.candidates.length - b.candidates.length ||
      Number(!!items.get(b.id)!.location) -
        Number(!!items.get(a.id)!.location) ||
      compareId(a.id, b.id)
  )
  const used = new Set<string>()
  for (const exact of [true, false]) {
    for (const row of ordered) {
      if (row.decision.kind !== 'unresolved') continue
      const item = items.get(row.id)!
      const manager = gearManager(db, row.id)
      let best: ReturnType<typeof manager.get>
      for (const id of row.candidates) {
        if (used.has(id)) continue
        const local = manager.get(id)!
        const same =
          local.level === item.level &&
          (!('phase' in item) ||
            ('phase' in local &&
              local.phase === item.phase &&
              local.modification === item.modification))
        if (exact !== same) continue
        // Prefer the same wearer and the closest previous upgrade. Among
        // indistinguishable copies, retain IDs with flags or saved builds.
        if (!best) {
          best = local
          continue
        }
        const preference =
          Number(local.location === item.location) -
            Number(best.location === item.location) ||
          local.level - best.level ||
          ('phase' in local && 'phase' in best
            ? local.modification - best.modification || local.phase - best.phase
            : 0) ||
          Number(protectedIds.has(id)) - Number(protectedIds.has(best.id)) ||
          compareId(best.id, id)
        if (preference > 0) best = local
      }
      if (best) {
        used.add(best.id)
        row.decision = { kind: 'match', localId: best.id }
      } else if (!exact) row.decision = { kind: 'separate' }
    }
  }
}

function initial(item: Pick<IDisc, 'substats' | 'level'>) {
  return (
    item.substats.reduce((n, s) => n + s.upgrades, 0) -
    Math.floor(item.level / 3)
  )
}

function prepareMatches(
  db: ZzzDatabase,
  snapshot: Inventory,
  reassignment: boolean,
  automatic: boolean
) {
  const exact = new Set<string>()
  const protectedIds = new Set<string>()
  for (const { builds } of db.generatedBuildList.values)
    for (const { discIds, wengineId } of builds) {
      if (wengineId) protectedIds.add(wengineId)
      for (const id of Object.values(discIds)) if (id) protectedIds.add(id)
    }
  const engines = new Map<string, string[]>()
  for (const engine of db.wengines.values) {
    if (engine.lock) protectedIds.add(engine.id)
    if (!engines.has(engine.key)) engines.set(engine.key, [])
    engines.get(engine.key)!.push(engine.id)
  }
  const groups = new Map<string, ICachedDisc[]>()
  for (const local of db.discs.values) {
    if (local.lock || local.trash) protectedIds.add(local.id)
    const key = `${discGroup(local)}:${initial(local)}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(local)
  }
  const discs = snapshot.discs.map((disc): LiveImportMatch => {
    // Stat order can differ between a file and Fetcher. A shorter prefix
    // must not match, and each additional roll must be accounted for.
    const candidates: string[] = []
    const key = `${discGroup(disc)}:${initial(disc)}`
    for (const local of groups.get(key) ?? []) {
      if (
        local.level > disc.level ||
        !local.substats.every((old) =>
          disc.substats.some(
            (s) => s.key === old.key && s.upgrades >= old.upgrades
          )
        )
      )
        continue
      candidates.push(local.id)
      if (local.level === disc.level) exact.add(disc.id)
    }
    return { id: disc.id, candidates, decision: { kind: 'unresolved' } }
  })
  const wengines = snapshot.wengines.map((engine): LiveImportMatch => {
    const { duplicated, upgraded } = db.wengines.findDups(
      {
        ...engine,
        lock: false,
      },
      engines.get(engine.key) ?? []
    )
    if (duplicated.length) exact.add(engine.id)
    return {
      id: engine.id,
      decision: { kind: 'unresolved' },
      candidates: [...duplicated, ...upgraded].map((w) => w.id),
    }
  })
  // Count both sides of the match. Two remote copies competing for a
  // single local item are just as ambiguous as two local candidates.
  const rows: LiveImportMatch[] = [...discs, ...wengines]
  if (automatic) {
    autoMatch(db, snapshot, rows, protectedIds)
    return () => ({ discs, wengines, conflicts: [], ready: true })
  }
  const counts = new Map<string, number>()
  for (const { candidates } of rows)
    for (const id of candidates) counts.set(id, (counts.get(id) ?? 0) + 1)
  const conflicts: LiveImportPreview['conflicts'] = []
  const indices = new Map<string, number>()
  for (const items of [discs, wengines]) {
    items.forEach((row, i) => {
      const { id, candidates } = row
      indices.set(id, i)
      if (!candidates.length) row.decision = { kind: 'separate' }
      else if (
        !reassignment &&
        exact.has(id) &&
        candidates.length === 1 &&
        !protectedIds.has(candidates[0]) &&
        counts.get(candidates[0]) === 1
      )
        row.decision = { kind: 'match', localId: candidates[0] }
      else conflicts.push(row)
    })
    deepFreeze(items)
  }
  Object.freeze(conflicts)
  return (choices: LiveImportChoices) => {
    const used = new Set<string>()
    let remaining = conflicts.length
    let selectedDiscs = discs
    let selectedEngines = wengines
    for (const [id, choice] of Object.entries(choices)) {
      const i = indices.get(id)
      if (i === undefined) return
      const isDisc = id.startsWith('disc:')
      const row = (isDisc ? discs : wengines)[i]
      if (choice !== null) {
        if (used.has(choice) || !row.candidates.includes(choice)) return
        used.add(choice)
      }
      if (row.decision.kind === 'unresolved') remaining--
      const selected: LiveImportMatch = {
        ...row,
        decision:
          choice === null
            ? { kind: 'separate' }
            : { kind: 'match', localId: choice },
      }
      if (isDisc) {
        if (selectedDiscs === discs) selectedDiscs = discs.slice()
        selectedDiscs[i] = deepFreeze(selected)
      } else {
        if (selectedEngines === wengines) selectedEngines = wengines.slice()
        selectedEngines[i] = deepFreeze(selected)
      }
    }
    Object.freeze(selectedDiscs)
    Object.freeze(selectedEngines)
    return {
      discs: selectedDiscs,
      wengines: selectedEngines,
      conflicts,
      ready: !remaining,
    }
  }
}

function matchedIds(plan: Pick<LiveImportPreview, 'discs' | 'wengines'>) {
  const ids: Record<string, string> = {}
  for (const { id, decision } of [...plan.discs, ...plan.wengines])
    if (decision.kind === 'match') ids[id] = decision.localId
  return ids
}

// Use the same positions for review and for detaching displaced equipment.
function equipmentChanges(
  db: ZzzDatabase,
  snapshot: Inventory,
  prior: Record<string, string>
) {
  const agents = new Set(snapshot.agents.map((agent) => agent.key))
  const matched = new Set(Object.values(prior))
  const positions = new Map<string, EquipmentChange>()
  function position(agent: CharacterKey, slot: EquipmentChange['slot']) {
    const key = `${agent}:${slot}`
    if (!positions.has(key)) positions.set(key, { agent, slot })
    return positions.get(key)!
  }
  for (const manager of [db.discs, db.wengines])
    for (const item of manager.values) {
      const { location, id } = item
      if (!location || !(agents.has(location) || matched.has(id))) continue
      const slot = 'slotKey' in item ? item.slotKey : 'wengine'
      position(location, slot).before = {
        id,
        key: 'setKey' in item ? item.setKey : item.key,
      }
    }
  for (const item of [...snapshot.discs, ...snapshot.wengines]) {
    if (!item.location) continue
    const slot = 'slotKey' in item ? item.slotKey : 'wengine'
    position(item.location, slot).after = {
      id: prior[item.id] ?? item.id,
      key: 'setKey' in item ? item.setKey : item.key,
    }
  }
  return [...positions.values()].filter(
    ({ before, after }) => before?.id !== after?.id
  )
}

function reconcile(
  db: ZzzDatabase,
  snapshot: Inventory,
  prior: Record<string, string>,
  replaced: Replaced[],
  mirror: boolean,
  consumed: (id: string) => boolean
) {
  // A normal equipment edit swaps occupants. Detach moves first so that
  // displaced local gear goes to inventory, never to the previous owner.
  for (const { slot, before } of equipmentChanges(db, snapshot, prior)) {
    const manager = slot === 'wengine' ? db.wengines : db.discs
    if (before && !manager.set(before.id, { location: '' })) return
  }
  const ids = upsert(db, snapshot, prior, consumed)
  if (!ids) return
  db.generatedBuildList.batchRemovals(() => {
    if (mirror) {
      // Allocate new IDs before removing old rows. A saved build must never
      // inherit an unrelated replacement just because a local ID became free.
      const retained = new Set(Object.values(ids))
      for (const manager of [db.discs, db.wengines])
        for (const id of [...manager.keys])
          if (!retained.has(id)) manager.remove(id)
    } else {
      for (const [remote, local] of Object.entries(prior)) {
        if (ids[remote]) continue
        gearManager(db, remote).remove(local)
      }
      for (const { remote, local } of replaced)
        gearManager(db, remote).remove(local)
    }
  })
  return ids
}

function upsert(
  db: ZzzDatabase,
  snapshot: Pick<Inventory, 'agents' | 'discs' | 'wengines'>,
  prior: Record<string, string>,
  consumed: (id: string) => boolean
) {
  const ids: Record<string, string> = {}
  // All new discs of an update get the same date. Stored ones keep theirs.
  const addedDate = Date.now()
  for (const row of snapshot.agents) {
    const agent =
      row.potential !== undefined && consumed(row.id)
        ? { ...row, potential: undefined }
        : row
    if (progression(db, agent) === 'unchanged') continue
    const potential = agent.potential ?? db.chars.get(agent.key)?.potential ?? 0
    if (!db.chars.set(agent.key, { ...agent, potential })) return
  }
  for (const disc of snapshot.discs) {
    const id = prior[disc.id] ?? db.discs.generateKey()
    const old = db.discs.get(id)
    ids[disc.id] = id
    const fresh = !consumed(disc.id)
    const lock = (fresh ? disc.lock : undefined) ?? old?.lock ?? false
    const trash = (fresh ? disc.trash : undefined) ?? old?.trash ?? false
    if (
      old &&
      old.location === disc.location &&
      old.lock === lock &&
      old.trash === trash &&
      !discStatsChanged(old, disc)
    )
      continue
    if (!db.discs.set(id, { ...disc, lock, trash, addedDate })) return
  }
  for (const engine of snapshot.wengines) {
    const id = prior[engine.id] ?? db.wengines.generateKey()
    ids[engine.id] = id
    const old = db.wengines.get(id)
    const lock =
      (consumed(engine.id) ? undefined : engine.lock) ?? old?.lock ?? false
    if (
      old &&
      !wengineStatsChanged(old, engine) &&
      old.location === engine.location &&
      old.lock === lock
    )
      continue
    if (!db.wengines.set(id, { ...engine, lock })) return
  }
  return ids
}

// The client supplies immutable snapshots, so this is a reference comparison.
// For mutable callers, compare the two parsed values to catch in-place edits.
function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => sameData(Reflect.get(a, key), Reflect.get(b, key)))
  )
}

export class Reconciliation {
  constructor(
    private db: ZzzDatabase,
    private clone: (incremental?: boolean) => ZzzDatabase,
    private current: () => {
      link: Link | undefined
      unlinked: 'unlinked' | undefined
      removals: string[][]
      remoteIds: ReadonlyMap<string, string>
      localIds: ReadonlyMap<string, string>
      publish: (next: Link, patch?: IdPatch) => void
    }
  ) {}
  private pending:
    | {
        review: LiveImportPreview
        resolve: ReturnType<typeof prepareMatches> | undefined
        current: (source: unknown, next: Inventory) => boolean
      }
    | undefined

  readonly unknownItems = unknownItems
  /** Review the first complete snapshot. A new review supersedes the last one. */
  preview(input: unknown, choices: LiveImportChoices | 'auto' | 'mirror' = {}) {
    const previous = this.pending
    this.cancel()
    const { link, unlinked } = this.current()
    if (link) return 'already-linked' as const
    const data = inventory(input)
    if (typeof data === 'string') return data
    const cached = previous?.current(input, data) ? previous : undefined
    const automatic = typeof choices === 'string'
    const resolve =
      (!automatic && cached?.resolve) ||
      prepareMatches(this.db, data, !!unlinked, automatic)
    const plan = resolve(automatic ? {} : choices)
    if (!plan) return 'invalid-choice' as const
    const { db } = this
    const { storage, dbIndex } = db
    const agents: LiveImportPreview['agents'] =
      cached?.review.agents ??
      data.agents.map((agent) => ({
        key: agent.key,
        action: progression(db, agent),
      }))
    const review = deepFreeze({
      mirror: choices === 'mirror',
      slot: dbIndex,
      accountId: data.account.id,
      agents,
      equipment: plan.ready ? equipmentChanges(db, data, matchedIds(plan)) : [],
      ...plan,
    })
    const chars = db.chars.values
    const discs = db.discs.values
    const engines = db.wengines.values
    const builds = db.generatedBuildList.values
    this.pending = {
      review,
      resolve: automatic ? undefined : resolve,
      current: (source, next) =>
        source === input &&
        db.storage === storage &&
        db.dbIndex === dbIndex &&
        chars === db.chars.values &&
        discs === db.discs.values &&
        engines === db.wengines.values &&
        builds === db.generatedBuildList.values &&
        sameData(data, next),
    }
    return review
  }
  cancel() {
    this.pending = undefined
  }
  /** Apply only the next frame of a linked capture. Otherwise the socket
   * must supply its complete inventory for review or catch-up. */
  applyDelta(changes: LiveDelta) {
    const { db } = this
    const { link, removals, remoteIds, localIds, publish } = this.current()
    if (
      !link ||
      link.legacy ||
      removals.length ||
      link.slot !== db.dbIndex ||
      link.accountId !== changes.account.id ||
      link.runId !== changes.runId ||
      link.captureSession !== changes.captureSession ||
      link.seq !== changes.baseSeq
    )
      return 'snapshot-required'
    const rows = deltaRows(changes)
    if (typeof rows === 'string') return rows
    const removed = [
      ...(changes.discs?.remove ?? []),
      ...(changes.wengines?.remove ?? []),
    ]
    const prior: Record<string, string> = {}
    const patch: IdPatch = {}
    const staged = this.clone(true)
    const ids = staged.dbMeta.batchEdits(() => {
      // An Agent joining the captured roster can already have local gear.
      // The snapshot owns their slots, including the ones it leaves empty.
      for (const agent of rows.agents) {
        const old = staged.chars.get(agent.key)
        if (!old) continue
        for (const id of Object.values(old.equippedDiscs))
          if (
            id &&
            !remoteIds.has(id) &&
            !staged.discs.set(id, { location: '' })
          )
            return
        const engine = old.equippedWengine
        if (
          engine &&
          !remoteIds.has(engine) &&
          !staged.wengines.set(engine, { location: '' })
        )
          return
      }
      for (const item of [...rows.discs, ...rows.wengines]) {
        const manager = gearManager(staged, item.id)
        const id = localIds.get(item.id)
        if (!id) continue
        prior[item.id] = id
        const old = manager.get(id)
        if (!old) return
        if (
          old.location &&
          old.location !== item.location &&
          !manager.set(id, { location: '' })
        )
          return
      }
      const replaced = takeReplaced(staged, rows, prior)
      const ids = upsert(staged, rows, prior, () => false)
      if (!ids) return
      for (const remote in ids) if (!prior[remote]) patch[remote] = ids[remote]
      if (removed.length || replaced.length) {
        const lists = staged.generatedBuildList
        lists.stageFrom(db.generatedBuildList)
        lists.cachedEntries = db.generatedBuildList.entries
        lists.batchRemovals(() => {
          for (const remote of removed) {
            const local = localIds.get(remote)
            if (!local) continue
            gearManager(staged, remote).remove(local)
            patch[remote] = null
          }
          for (const { remote, local } of replaced)
            gearManager(staged, remote).remove(local)
        })
      }
      return ids
    })
    if (!ids) return 'invalid'
    const next = { ...link, seq: changes.seq }
    return commitInventory({
      db,
      staged,
      previous: link,
      removals: [],
      link: next,
      replay: false,
      backUpFirst: false,
      publish: () => publish(next, patch),
      incremental: patch,
    })
  }
  /**
   * Confirm with the latest ready preview and the current snapshot.
   * Full snapshots also repair a linked slot after reconnect or a missed
   * delta. Lease, current Run and active slot are caller checks.
   */
  apply(
    input: unknown,
    review?: LiveImportPreview,
    receivedAt?: ReadonlyMap<string, number>
  ) {
    const pending = this.pending
    this.cancel()
    const data = inventory(input)
    if (typeof data === 'string') return data
    const { db } = this
    const { link, removals, unlinked, localIds, publish } = this.current()
    let replay = false
    let consumed: (id: string) => boolean = () => false
    let prior: Record<string, string>
    if (link) {
      prior = Object.fromEntries(localIds)
      if (review) return 'stale'
      if (link.accountId !== data.account.id || link.slot !== db.dbIndex)
        return 'mismatch'
      if (link.runId === data.runId) {
        if (data.captureSession < link.captureSession) return 'stale'
        if (data.captureSession === link.captureSession) {
          if (data.seq < link.seq) return 'stale'
          replay = data.seq === link.seq
          // A fresh snapshot can repair local equipment after time offline.
          // Already consumed optional fields must not overwrite local edits.
          consumed = (id) => (receivedAt?.get(id) ?? data.seq) <= link.seq
        }
      }
      // A damaged or partial restore can leave dangling or overlapping IDs.
      // Never let an addition take one of those positions before a removal.
      const mapped = new Set<string>()
      for (const [remote, local] of Object.entries(prior)) {
        if (mapped.has(local) || !gearManager(db, remote).get(local))
          return 'stale'
        mapped.add(local)
      }
    } else {
      if (!review?.ready || pending?.review !== review) return 'review-required'
      if (!pending.current(input, data)) return 'stale'
      prior = matchedIds(review)
    }
    const replaced = takeReplaced(db, data, prior)
    // The same sequence can't bring new gear.
    if (replay && replaced.length) return 'stale'
    const mirror = link?.mirror ?? review?.mirror ?? false
    const staged = this.clone()
    const ids = staged.dbMeta.batchEdits(() =>
      reconcile(staged, data, prior, replaced, mirror, consumed)
    )
    if (!ids) return 'invalid'
    if (replay && link && Object.keys(prior).some((id) => !ids[id]))
      return 'stale'
    const { runId, captureSession, seq } = data
    const next = {
      slot: db.dbIndex,
      accountId: data.account.id,
      runId,
      captureSession,
      seq,
      ids,
      patches: [],
      ...(mirror && { mirror: true as const }),
    }
    return commitInventory({
      db,
      staged,
      previous: link ?? unlinked,
      removals,
      link: next,
      replay,
      backUpFirst: !link && mirror,
      publish: () => publish(next),
    })
  }
}
