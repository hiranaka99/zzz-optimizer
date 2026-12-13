import { deepFreeze } from '@genshin-optimizer/common/util'
import type { CharacterKey } from '@genshin-optimizer/zzz/consts'
import { type IDisc, skillKeys } from '@genshin-optimizer/zzz/zood'
import { z } from 'zod'
import type { ICachedDisc } from '../../Interfaces'
import type { ZzzDatabase } from '../Database'
import { commitInventory, linkKey } from './commit'
import { type Inventory, snapshotSchema } from './snapshot'

export type LiveImportChoices = Readonly<Record<string, string | null>>
export type LiveImportMatch = {
  id: string
  candidates: string[]
  /** undefined requires a decision, null means add a separate copy. */
  localId?: string | null
}
export type LiveImportPreview = {
  slot: ZzzDatabase['dbIndex']
  accountId: string
  ready: boolean
  agents: { key: CharacterKey; action: 'add' | 'update' | 'unchanged' }[]
  discs: LiveImportMatch[]
  wengines: LiveImportMatch[]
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

function discGroup({
  setKey,
  slotKey,
  rarity,
  mainStatKey,
}: Pick<IDisc, 'setKey' | 'slotKey' | 'rarity' | 'mainStatKey'>) {
  return [setKey, slotKey, rarity, mainStatKey].join(':')
}
function matches(
  db: ZzzDatabase,
  snapshot: Inventory,
  choices: LiveImportChoices
) {
  const exact = new Set<string>()
  const groups = new Map<string, ICachedDisc[]>()
  for (const local of db.discs.values) {
    const key = discGroup(local)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(local)
  }
  const discs = snapshot.discs.map((disc) => {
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
    return { id: disc.id, candidates }
  })
  const wengines = snapshot.wengines.map((engine) => {
    const { duplicated, upgraded } = db.wengines.findDups({
      ...engine,
      lock: false,
    })
    if (duplicated.length) exact.add(engine.id)
    return {
      id: engine.id,
      candidates: [...duplicated, ...upgraded].map((w) => w.id),
    }
  })
  // Count both sides of the match. Two remote copies competing for a
  // single local item are just as ambiguous as two local candidates.
  const rows: LiveImportMatch[] = [...discs, ...wengines]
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
      row.localId = choice
    } else if (!candidates.length) row.localId = null
    else if (
      exact.has(id) &&
      candidates.length === 1 &&
      counts.get(candidates[0]) === 1
    )
      row.localId = candidates[0]
  }
  return {
    discs,
    wengines,
    ready: rows.every((row) => row.localId !== undefined),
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
})
type Link = z.infer<typeof linkSchema>

function reconcile(
  db: ZzzDatabase,
  snapshot: Inventory,
  prior: Record<string, string>
) {
  const ids: Record<string, string> = {}
  // A normal equipment edit swaps occupants. Detach moves first so that
  // displaced local gear goes to inventory, never to the previous owner.
  const agents = new Set(snapshot.agents.map((agent) => agent.key))
  const destinations = new Map<string, string>()
  for (const item of [...snapshot.discs, ...snapshot.wengines])
    if (prior[item.id]) destinations.set(prior[item.id], item.location)
  for (const manager of [db.discs, db.wengines])
    for (const { id, location } of manager.values)
      if (
        location &&
        (agents.has(location) || destinations.has(id)) &&
        destinations.get(id) !== location &&
        !manager.set(id, { location: '' })
      )
        return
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
  for (const [remote, local] of Object.entries(prior)) {
    if (ids[remote]) continue
    const manager = remote.startsWith('disc:') ? db.discs : db.wengines
    manager.remove(local)
  }
  return ids
}

export class LiveImport {
  private link: Link | undefined
  constructor(
    private db: ZzzDatabase,
    private clone: () => ZzzDatabase
  ) {
    const link = linkSchema.safeParse(db.storage.get(linkKey)).data
    if (link?.slot === db.dbIndex) this.link = link
  }
  get accountId() {
    return this.link?.accountId
  }
  copyFrom(source: LiveImport) {
    if (source.link?.slot === this.db.dbIndex) this.link = source.link
  }
  /** Local IDs are reusable immediately after a manual deletion. */
  forget(localId: string) {
    if (!this.link) return
    const mapping = Object.entries(this.link.ids).find(
      ([, id]) => id === localId
    )
    if (!mapping) return
    const ids = { ...this.link.ids }
    delete ids[mapping[0]]
    const next = { ...this.link, ids }
    this.db.storage.set(linkKey, next)
    this.link = next
  }
  // Slot backups and swaps include the link. ZOD exports never do.
  saveStorage() {
    if (this.link) this.db.storage.set(linkKey, this.link)
  }
  clearStorage() {
    this.cancel()
    this.db.storage.remove(linkKey)
  }
  unlink() {
    this.clearStorage()
    if (!this.link) return
    this.link = undefined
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
  preview(input: unknown, choices: LiveImportChoices = {}) {
    this.cancel()
    if (this.link) return 'already-linked' as const
    const { data } = snapshotSchema.safeParse(input)
    if (!data) return 'invalid' as const
    const plan = matches(this.db, data, choices)
    if (!plan) return 'invalid-choice' as const
    const { db } = this
    const { storage, dbIndex } = db
    const agents: LiveImportPreview['agents'] = data.agents.map((agent) => ({
      key: agent.key,
      action: progression(db, agent),
    }))
    const review = deepFreeze({
      slot: dbIndex,
      accountId: data.account.id,
      agents,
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
  apply(input: unknown, review?: LiveImportPreview) {
    const pending = this.pending
    this.cancel()
    const { data } = snapshotSchema.safeParse(input)
    if (!data) return 'invalid'
    const { db, link } = this
    const prior: Record<string, string> = {}
    if (link) {
      if (review) return 'stale'
      if (link.accountId !== data.account.id || link.slot !== db.dbIndex)
        return 'mismatch'
      if (link.runId === data.runId) {
        if (data.captureSession < link.captureSession) return 'stale'
        if (data.captureSession === link.captureSession && data.seq <= link.seq)
          return data.seq === link.seq ? 'duplicate' : 'stale'
      }
      // A damaged or partial restore can leave dangling or overlapping IDs.
      // Never let an addition take one of those positions before a removal.
      const mapped = new Set<string>()
      for (const [remote, local] of Object.entries(link.ids)) {
        const manager = remote.startsWith('disc:') ? db.discs : db.wengines
        if (mapped.has(local) || !manager.get(local)) return 'stale'
        mapped.add(local)
      }
    } else {
      if (!review?.ready || pending?.review !== review) return 'review-required'
      if (!pending.current(data)) return 'stale'
      for (const row of [...review.discs, ...review.wengines])
        if (row.localId) prior[row.id] = row.localId
    }
    const staged = this.clone()
    const ids = staged.dbMeta.batchEdits(() =>
      reconcile(staged, data, link?.ids ?? prior)
    )
    if (!ids) return 'invalid'
    const { runId, captureSession, seq } = data
    const next = {
      slot: db.dbIndex,
      accountId: data.account.id,
      runId,
      captureSession,
      seq,
      ids,
    }
    return commitInventory(db, staged, link, next, () => {
      this.link = next
    })
  }
}
