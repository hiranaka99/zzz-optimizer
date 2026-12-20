import { deepFreeze, unzipFromB64Gzip } from '@genshin-optimizer/common/util'
import type { CharacterKey, DiscSlotKey } from '@genshin-optimizer/zzz/consts'
import { type IDisc, skillKeys } from '@genshin-optimizer/zzz/zood'
import { z } from 'zod'
import type { ICachedDisc } from '../../Interfaces'
import type { ZzzDatabase } from '../Database'
import { discGroup } from '../DataManagers/DiscDataManager'
import { backupKey, commitInventory, linkKey } from './commit'
import { type Inventory, snapshotSchema } from './snapshot'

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
    ...skillKeys,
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
      a.id.localeCompare(b.id)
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
          best.id.localeCompare(id)
        if (preference > 0) best = local
      }
      if (best) {
        used.add(best.id)
        row.decision = { kind: 'match', localId: best.id }
      } else if (!exact) row.decision = { kind: 'separate' }
    }
  }
}

function matches(
  db: ZzzDatabase,
  snapshot: Inventory,
  choices: LiveImportChoices | 'auto' | 'mirror',
  reassignment: boolean
) {
  const exact = new Set<string>()
  const protectedIds = new Set<string>()
  for (const { builds } of db.generatedBuildList.values)
    for (const { discIds, wengineId } of builds) {
      if (wengineId) protectedIds.add(wengineId)
      for (const id of Object.values(discIds)) if (id) protectedIds.add(id)
    }
  for (const engine of db.wengines.values)
    if (engine.lock) protectedIds.add(engine.id)
  const groups = new Map<string, ICachedDisc[]>()
  for (const local of db.discs.values) {
    if (local.lock || local.trash) protectedIds.add(local.id)
    const key = discGroup(local)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(local)
  }
  const discs = snapshot.discs.map((disc): LiveImportMatch => {
    // Stat order can differ between a file and Fetcher. A shorter prefix
    // must not match, and each additional roll must be accounted for.
    const candidates: string[] = []
    for (const local of groups.get(discGroup(disc)) ?? []) {
      if (
        local.level > disc.level ||
        !local.substats.every((old) =>
          disc.substats.some(
            (s) => s.key === old.key && s.upgrades >= old.upgrades
          )
        )
      )
        continue
      const initial = (item: Pick<IDisc, 'substats' | 'level'>) =>
        item.substats.reduce((n, s) => n + s.upgrades, 0) -
        Math.floor(item.level / 3)
      if (initial(disc) !== initial(local)) continue
      candidates.push(local.id)
      if (local.level === disc.level) exact.add(disc.id)
    }
    return { id: disc.id, candidates, decision: { kind: 'unresolved' } }
  })
  const wengines = snapshot.wengines.map((engine): LiveImportMatch => {
    const { duplicated, upgraded } = db.wengines.findDups({
      ...engine,
      lock: false,
    })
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
  if (typeof choices === 'string') {
    autoMatch(db, snapshot, rows, protectedIds)
    return { discs, wengines, ready: true }
  }
  const remoteIds = new Set(rows.map((row) => row.id))
  if (Object.keys(choices).some((id) => !remoteIds.has(id))) return
  const counts = new Map<string, number>()
  for (const { candidates } of rows)
    for (const id of candidates) counts.set(id, (counts.get(id) ?? 0) + 1)
  const used = new Set<string>()
  for (const row of rows) {
    const { id, candidates } = row
    if (Object.hasOwn(choices, id)) {
      const choice = choices[id]
      if (choice !== null) {
        if (used.has(choice) || !candidates.includes(choice)) return
        used.add(choice)
      }
      row.decision =
        choice === null
          ? { kind: 'separate' }
          : { kind: 'match', localId: choice }
    } else if (!candidates.length) row.decision = { kind: 'separate' }
    else if (
      !reassignment &&
      exact.has(id) &&
      candidates.length === 1 &&
      !protectedIds.has(candidates[0]) &&
      counts.get(candidates[0]) === 1
    )
      row.decision = { kind: 'match', localId: candidates[0] }
  }
  return {
    discs,
    wengines,
    ready: rows.every((row) => row.decision.kind !== 'unresolved'),
  }
}

const linkSchema = z.object({
  slot: z.literal([1, 2, 3, 4]),
  accountId: z.string().min(1),
  runId: z.string().min(1),
  captureSession: z.int().positive(),
  seq: z.int().positive(),
  ids: z.record(
    z.string().regex(/^(disc|wengine):[1-9]\d*$/),
    z.string().min(1)
  ),
  mirror: z.literal(true).optional(),
})
type Link = z.infer<typeof linkSchema>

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
  mirror: boolean
) {
  const ids: Record<string, string> = {}
  // A normal equipment edit swaps occupants. Detach moves first so that
  // displaced local gear goes to inventory, never to the previous owner.
  for (const { slot, before } of equipmentChanges(db, snapshot, prior)) {
    const manager = slot === 'wengine' ? db.wengines : db.discs
    if (before && !manager.set(before.id, { location: '' })) return
  }
  for (const agent of snapshot.agents) {
    if (progression(db, agent) === 'unchanged') continue
    const potential = agent.potential ?? db.chars.get(agent.key)?.potential ?? 0
    if (!db.chars.set(agent.key, { ...agent, potential })) return
  }
  for (const disc of snapshot.discs) {
    const id = prior[disc.id] ?? db.discs.generateKey()
    const old = db.discs.get(id)
    ids[disc.id] = id
    const lock = disc.lock ?? old?.lock ?? false
    const trash = disc.trash ?? old?.trash ?? false
    if (old && discGroup(old) !== discGroup(disc)) return
    if (
      old &&
      old.level === disc.level &&
      old.location === disc.location &&
      old.lock === lock &&
      old.trash === trash &&
      old.substats.length === disc.substats.length &&
      old.substats.every(
        ({ key, upgrades }, i) =>
          key === disc.substats[i].key && upgrades === disc.substats[i].upgrades
      )
    )
      continue
    if (!db.discs.set(id, { ...disc, lock, trash })) return
  }
  for (const engine of snapshot.wengines) {
    const id = prior[engine.id] ?? db.wengines.generateKey()
    ids[engine.id] = id
    const old = db.wengines.get(id)
    const lock = engine.lock ?? old?.lock ?? false
    if (old && old.key !== engine.key) return
    if (
      old &&
      old.level === engine.level &&
      old.modification === engine.modification &&
      old.phase === engine.phase &&
      old.location === engine.location &&
      old.lock === lock
    )
      continue
    if (!db.wengines.set(id, { ...engine, lock })) return
  }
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
    }
  })
  return ids
}

export class LiveImport {
  private link: Link | undefined
  private remoteIds?: Map<string, string>
  // Keep only the fact that this slot has held another inventory. No
  // account or item IDs survive unlinking, including in slot backups.
  private unlinked: 'unlinked' | undefined
  constructor(
    private db: ZzzDatabase,
    private clone: () => ZzzDatabase
  ) {
    const stored = db.storage.get(linkKey)
    if (stored === 'unlinked') this.unlinked = stored
    const link = linkSchema.safeParse(stored).data
    if (link?.slot === db.dbIndex) this.link = link
  }
  get accountId() {
    return this.link?.accountId
  }
  get hasBackup() {
    return !!this.db.storage.getString(backupKey(this.db.dbIndex))
  }
  clearBackup(slot = this.db.dbIndex) {
    this.db.storage.remove(backupKey(slot))
  }
  backupJSON() {
    const raw = this.db.storage.get(backupKey(this.db.dbIndex))
    if (typeof raw === 'string') return unzipFromB64Gzip(raw)
    return undefined
  }
  private setLink(link?: Link) {
    this.link = link
    this.remoteIds = undefined
    this.forgotten.clear()
  }
  copyFrom(source: LiveImport) {
    this.unlinked = source.unlinked
    this.setLink(
      source.link?.slot === this.db.dbIndex ? source.link : undefined
    )
  }
  /** Local IDs are reusable immediately after a manual deletion. */
  forget(localId: string) {
    if (!this.link) return
    this.remoteIds ??= new Map(
      Object.entries(this.link.ids).map(([remote, local]) => [local, remote])
    )
    const remote = this.remoteIds.get(localId)
    if (!remote) return
    this.forgotten.add(remote)
    this.db.notifyStore(this.flushForgotten)
  }
  private readonly forgotten = new Set<string>()
  private flushForgotten = () => {
    if (!this.link || !this.remoteIds) return
    const ids = { ...this.link.ids }
    for (const remote of this.forgotten) delete ids[remote]
    const next = { ...this.link, ids }
    try {
      this.db.storage.set(linkKey, next)
      for (const remote of this.forgotten)
        this.remoteIds.delete(this.link.ids[remote])
      this.link = next
    } finally {
      this.forgotten.clear()
    }
  }
  // Slot backups and swaps include the link. ZOD exports never do.
  saveStorage() {
    if (this.link) this.db.storage.set(linkKey, this.link)
    else if (this.unlinked) this.db.storage.set(linkKey, this.unlinked)
  }
  clearStorage() {
    this.cancel()
    this.db.storage.remove(linkKey)
  }
  reset() {
    this.clearStorage()
    this.clearBackup()
    this.setLink(undefined)
    this.unlinked = undefined
  }
  unlink() {
    this.cancel()
    if (!this.link) return
    this.db.storage.set(linkKey, 'unlinked')
    this.unlinked = 'unlinked'
    this.setLink(undefined)
    // Schedule a slot backup without changing the inventory's edit date.
    this.db.dbMeta.trigger('update', this.db.dbMeta.get())
  }
  private pending:
    | {
        review: LiveImportPreview
        current: (input: Inventory) => boolean
      }
    | undefined

  /** Review the first complete snapshot. A new review supersedes the last one. */
  preview(input: unknown, choices: LiveImportChoices | 'auto' | 'mirror' = {}) {
    this.cancel()
    if (this.link) return 'already-linked' as const
    const { data } = snapshotSchema.safeParse(input)
    if (!data) return 'invalid' as const
    const plan = matches(this.db, data, choices, !!this.unlinked)
    if (!plan) return 'invalid-choice' as const
    const { db } = this
    const { storage, dbIndex } = db
    const agents: LiveImportPreview['agents'] = data.agents.map((agent) => ({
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
      current: (input) =>
        db.storage === storage &&
        db.dbIndex === dbIndex &&
        chars === db.chars.values &&
        discs === db.discs.values &&
        engines === db.wengines.values &&
        builds === db.generatedBuildList.values &&
        JSON.stringify(data) === JSON.stringify(input),
    }
    return review
  }
  cancel() {
    this.pending = undefined
  }
  /**
   * Confirm with the latest ready preview and the current snapshot.
   * For a linked slot, pass only the active client's complete snapshot,
   * including after a delta. Lease, current Run and active slot are caller checks.
   */
  apply(
    input: unknown,
    review?: LiveImportPreview,
    receivedAt?: ReadonlyMap<string, number>
  ) {
    const pending = this.pending
    this.cancel()
    const { data } = snapshotSchema.safeParse(input)
    if (!data) return 'invalid'
    const { db, link } = this
    let replay = false
    let prior: Record<string, string>
    if (link) {
      prior = link.ids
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
          const consumed = (id: string) =>
            (receivedAt?.get(id) ?? data.seq) <= link.seq
          for (const disc of data.discs) {
            if (!consumed(disc.id)) continue
            delete disc.lock
            delete disc.trash
          }
          for (const engine of data.wengines)
            if (consumed(engine.id)) delete engine.lock
          for (const agent of data.agents)
            if (consumed(agent.id)) delete agent.potential
        }
      }
      // A damaged or partial restore can leave dangling or overlapping IDs.
      // Never let an addition take one of those positions before a removal.
      const mapped = new Set<string>()
      for (const [remote, local] of Object.entries(link.ids)) {
        if (mapped.has(local) || !gearManager(db, remote).get(local))
          return 'stale'
        mapped.add(local)
      }
    } else {
      if (!review?.ready || pending?.review !== review) return 'review-required'
      if (!pending.current(data)) return 'stale'
      prior = matchedIds(review)
    }
    const mirror = link?.mirror ?? review?.mirror ?? false
    const staged = this.clone()
    const ids = staged.dbMeta.batchEdits(() =>
      reconcile(staged, data, prior, mirror)
    )
    if (!ids) return 'invalid'
    if (replay && link && Object.keys(link.ids).some((id) => !ids[id]))
      return 'stale'
    const { runId, captureSession, seq } = data
    const next = {
      slot: db.dbIndex,
      accountId: data.account.id,
      runId,
      captureSession,
      seq,
      ids,
      ...(mirror && { mirror: true as const }),
    }
    return commitInventory(
      db,
      staged,
      link ?? this.unlinked,
      next,
      replay,
      !link && mirror,
      () => {
        this.unlinked = undefined
        this.setLink(next)
      }
    )
  }
}
