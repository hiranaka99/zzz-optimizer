import { isLoadError } from '@genshin-optimizer/common/util'
import type { Progress } from '@genshin-optimizer/game-opt/solver'
import {
  allDiscSlotKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  type BangbooEffect,
  countedHits,
  type critModeKey,
  discStatsChanged,
  type FilterGroup,
  filterFields,
  type OptConfig,
  type StatFilterTag,
  type TargetHit,
  type TeamConditional,
  wengineStatsChanged,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import type { Calculator } from '@genshin-optimizer/zzz/formula'
import type {
  BuildSolver,
  BuildSolverArgs,
  LimitCheck,
  TargetFrame,
} from '@genshin-optimizer/zzz/solver'
import { assetMissing, reloadTimeout } from '@genshin-optimizer/zzz/util'

/**
 * What a running Search can be stopped by, other than Cancel. When one edit
 * changes several inputs, the first one here is named. The number of workers
 * comes last, so it is only named when nothing that affects the answer changed.
 */
const stopReasons = [
  'targetAgent',
  'hitMode',
  'target',
  'secondStat',
  'statLimits',
  'wengineFilters',
  'discFilters',
  'buildLimit',
  'setup',
  'protectedAgents',
  'inventory',
  'workers',
] as const
export type StopReason =
  | (typeof stopReasons)[number]
  /** The target can't be used any more, see `setBlocked`. */
  | 'targetLost'

/** These belong to the Agent whose target is used, with their setup. */
const setupReasons: readonly StopReason[] = [
  'hitMode',
  'target',
  'setup',
  'targetLost',
]

export type SearchInputs = {
  /** Whose target and setup are used, if not the own ones. */
  targetAgent?: CharacterKey | undefined
  /**
   * Decides between equally good builds. Only for the target of another Agent,
   * so that a change of it leaves other searches alone.
   */
  secondStat?: StatFilterTag | undefined
  hitMode: critModeKey | undefined
  /** The hits of the target, chosen or recommended. */
  hits: readonly TargetHit[]
  optConfigId: string
  filters: OptConfig
  /**
   * Compared by identity. Replaced when anything `calc` holds changes, except
   * for the Agent's own gear, which every candidate build replaces anyway.
   */
  team: unknown
  /** Those that are on, to save with the builds. */
  conditionals: TeamConditional[]
  /** The one of the squad, to save with the builds. */
  bangboo: BangbooEffect | undefined
  /** The pieces that the filters allow, in inventory order, which breaks ties. */
  wengines: BuildSolverArgs['wengines']
  discsBySlot: BuildSolverArgs['discsBySlot']
  /** Whose pieces the player keeps out of it. */
  protectedAgents: readonly CharacterKey[]
  numWorkers: number
  calc: Calculator | null | undefined
  /** What `hits` stand for in `calc`. Missing while none is available. */
  target: readonly TargetFrame[] | undefined
  targetLabel: () => string | undefined
  /** One of `target` for each of several `hits`, to save what each adds. */
  hitFrames?: BuildSolverArgs['hitFrames']
  /** What the player calls several `hits`. */
  targetName?: string | undefined
}

type InputRule<T> = { reason: StopReason; same: (old: T, next: T) => boolean }
type InputKey = Exclude<keyof SearchInputs, 'filters'>

/** Every input needs an entry here. Justify each `undefined`. */
const inputRules: { [K in InputKey]: InputRule<SearchInputs[K]> | undefined } =
  {
    targetAgent: { reason: 'targetAgent', same: Object.is },
    secondStat: { reason: 'secondStat', same: sameJson },
    hitMode: { reason: 'hitMode', same: Object.is },
    // The order doesn't matter, nor does the count of a single hit. But another
    // Stunned state of the first hit outdates results on purpose, even without
    // stat limits: those limits and the stats shown follow that state.
    hits: {
      reason: 'target',
      same: (old, next) =>
        old[0]?.stunned === next[0]?.stunned &&
        sameJson(countedHits(old), countedHits(next)),
    },
    optConfigId: { reason: 'setup', same: Object.is },
    team: { reason: 'setup', same: Object.is },
    // `team` holds them.
    conditionals: undefined,
    bangboo: undefined,
    wengines: {
      reason: 'inventory',
      same: (old, next) => samePieces(old, next, wengineStatsChanged),
    },
    discsBySlot: {
      reason: 'inventory',
      same: (old, next) =>
        allDiscSlotKeys.every((slot) =>
          samePieces(old[slot], next[slot], discStatsChanged)
        ),
    },
    // It only matters through the pieces, and then explains their change.
    protectedAgents: undefined,
    numWorkers: { reason: 'workers', same: Object.is },
    // `team` stands for it, without the Agent's own gear.
    calc: undefined,
    // `hits` and `team` decide it. The Agent's own gear can only make a hit
    // inactive, such as by swapping out the W-Engine that deals it. A search
    // has that hit anyway, if it can choose the W-Engine.
    target: undefined,
    // They only name `hits`.
    targetLabel: undefined,
    targetName: undefined,
    // Like `target`, `hits` and `team` decide them.
    hitFrames: undefined,
  }

const filterReasons: Record<FilterGroup, StopReason> = {
  statLimit: 'statLimits',
  wengine: 'wengineFilters',
  disc: 'discFilters',
  buildLimit: 'buildLimit',
}

export type SearchSnapshot = {
  /** Finished only once the builds are saved. */
  status: 'idle' | 'running' | 'stopped' | 'failed' | 'finished'
  progress?: Progress
  stopped?: StopReason
  /** Whose setup the reason is about, if not the Agent's own. */
  stoppedFor?: CharacterKey
  failure?:
    | 'searchStartFailed'
    | 'searchLoadFailed'
    | 'searchFailed'
    | 'searchSaveFailed'
  results?: {
    count: number
    computed: number
    skipped: number
    /** The player ended the Search early, so better builds may exist. */
    partial?: true
  }
  /** Whether the results are what the same Search would still find now. */
  current: boolean
  /** Which stat limits rule out every build, when a Search found none. */
  limits?: LimitCheck[] | 'checking'
  /** Whether a Search can start. Unknown while there are no inputs. */
  ready?: boolean
}

/**
 * Runs an Agent's Searches, one at a time. It decides what stops them, saves
 * their builds and knows when the last results are no longer current.
 */
export type Search = {
  /**
   * Takes the inputs as they are now. Unchanged ones have no effect, so this
   * can be called on every render. Pass `undefined` while they aren't followed.
   */
  setInputs(inputs: SearchInputs | undefined): void
  /**
   * Whether the target that the player chose can't be used at all, so that there
   * are no inputs. It ends a running Search and none can start, not even later.
   */
  setBlocked(blocked: boolean): void
  /** Without inputs, the start waits for the next ones. */
  start(): void
  /** Ends a running Search early, but keeps the best builds it found so far. */
  stop(): void
  /** Ends a running Search and its checks, or dismisses why one stopped. */
  cancel(): void
  get(): SearchSnapshot
  subscribe(listener: () => void): () => void
}

export function createSearch({
  database,
  characterKey,
  solver,
}: {
  database: ZzzDatabase
  characterKey: CharacterKey
  solver: BuildSolver
}): Search {
  let snapshot: SearchSnapshot = { status: 'idle', current: false }
  const listeners = new Set<() => void>()
  /** Kept while they aren't followed, to notice what changed in between. */
  let inputs: SearchInputs | undefined
  let following = false
  let blocked = false
  let startWaiting = false
  /** Owns the solver, from the start of a Search or a check until its end. */
  let work: symbol | undefined
  let reloadTimer: ReturnType<typeof setTimeout> | undefined
  let savedList: ReturnType<typeof getSavedList>
  let stopping = false

  function update(change: Partial<SearchSnapshot>) {
    const next = { ...snapshot, ...change }
    const keys = Object.keys(next) as (keyof SearchSnapshot)[]
    if (keys.every((key) => next[key] === snapshot[key])) return
    snapshot = next
    for (const listener of listeners) listener()
  }
  /** Moves on to another state, which keeps nothing of the last one. */
  const enter = (state: Omit<SearchSnapshot, 'ready' | 'current'>) =>
    update({
      progress: undefined,
      stopped: undefined,
      stoppedFor: undefined,
      failure: undefined,
      results: undefined,
      limits: undefined,
      current: state.status === 'finished',
      ...state,
    })

  function endWork() {
    clearTimeout(reloadTimer)
    reloadTimer = undefined
    work = undefined
    solver.cancel()
    if (snapshot.limits === 'checking') update({ limits: undefined })
  }

  const getSavedList = (optConfigId: string) =>
    database.generatedBuildList.get(
      database.optConfigs.get(optConfigId)?.generatedBuildListId
    )

  function onChange(reason: StopReason) {
    const running = snapshot.status === 'running'
    if (work) endWork()
    if (running)
      enter({
        status: 'stopped',
        stopped: reason,
        stoppedFor: setupReasons.includes(reason)
          ? inputs?.targetAgent
          : undefined,
      })
    else if (reason !== 'workers') update({ current: false })
  }

  async function begin(used: SearchInputs) {
    const { calc, target, filters, optConfigId } = used
    if (!calc || !target || !isReady(used)) return
    // Take ownership before yielding for paint, while nothing is solving yet.
    const own = Symbol()
    work = own
    stopping = false
    enter({ status: 'running' })
    // Rich sheet titles can depend on the squad, so read the name right away.
    const targetLabel = used.targetLabel()
    const args: BuildSolverArgs = {
      characterKey,
      calc,
      target,
      hitFrames: used.hitFrames,
      secondStat: used.secondStat,
      statFilters: filters.statFilters,
      setFilter2: filters.setFilter2,
      setFilter4: filters.setFilter4,
      allowRainbow: filters.allowRainbow,
      wengines: used.wengines,
      discsBySlot: used.discsBySlot,
      numWorkers: used.numWorkers,
      numOfBuilds: filters.maxBuildsToShow,
    }
    let builds: Awaited<ReturnType<BuildSolver['findBuilds']>>
    try {
      // Preparing the solver blocks the page. Show that the Search started.
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => setTimeout(resolve, 0))
      })
      if (work !== own) return
      builds = await solver.findBuilds(args, (progress) => {
        if (work === own) update({ progress })
      })
    } catch (error) {
      if (work !== own) return
      if (isLoadError(error)) {
        if (assetMissing()) {
          reloadTimer = setTimeout(() => {
            if (work !== own) return
            reloadTimer = undefined
            work = undefined
            enter({ status: 'failed', failure: 'searchLoadFailed' })
          }, reloadTimeout)
          return
        }
        work = undefined
        enter({ status: 'failed', failure: 'searchLoadFailed' })
        return
      }
      work = undefined
      enter({
        status: 'failed',
        failure: snapshot.progress ? 'searchFailed' : 'searchStartFailed',
      })
      return
    }
    // A finished solver can still be cancelled before this gets its turn.
    if (work !== own) return
    work = undefined
    // It can also run to the end before it hears that it should stop.
    const partial = (stopping && !!snapshot.progress?.remaining) || undefined
    let saved = false
    try {
      saved = database.optConfigs.newOrSetGeneratedBuildList(optConfigId, {
        builds,
        buildDate: Date.now(),
        target: used.hits[0]?.ref,
        targetLabel,
        ...(used.hits.length > 1 && {
          hits: [...used.hits],
          // The player can name the target during the search.
          targetName: (inputs ?? used).targetName,
        }),
        ...(used.targetAgent && { targetAgent: used.targetAgent }),
        secondStat: used.secondStat,
        critMode: used.hitMode,
        conditionals: used.conditionals,
        bangboo: used.bangboo,
        partial,
      })
    } catch {
      // Storage can be full.
    }
    if (!saved) {
      enter({ status: 'failed', failure: 'searchSaveFailed' })
      return
    }
    savedList = getSavedList(optConfigId)
    const { computed = 0, skipped = 0 } = snapshot.progress ?? {}
    const results = { count: builds.length, computed, skipped, partial }
    if (builds.length || !activeLimits(filters).length) {
      enter({ status: 'finished', results })
      return
    }
    work = own
    enter({ status: 'finished', results, limits: 'checking' })
    const limits = await solver.checkLimits(args).catch(() => undefined)
    if (work !== own) return
    work = undefined
    update({ limits })
  }

  return {
    get: () => snapshot,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    setInputs(next) {
      following = !!next
      if (!next) {
        if (!blocked) update({ ready: undefined })
        return
      }
      // The panel can render before the page takes the block away.
      blocked = false
      const reason = inputs && changedInput(inputs, next)
      inputs = next
      if (reason) onChange(reason)
      // An import can replace the builds without changing any input.
      if (snapshot.current && getSavedList(next.optConfigId) !== savedList) {
        if (work) endWork()
        update({ current: false })
      }
      update({ ready: isReady(next) })
      if (!startWaiting) return
      startWaiting = false
      begin(next)
    },
    setBlocked(next) {
      if (blocked === next) return
      blocked = next
      update({ ready: next ? false : undefined })
      if (!next) return
      startWaiting = false
      onChange('targetLost')
    },
    start() {
      if (snapshot.status === 'running') return
      if (work) endWork()
      enter({ status: 'idle' })
      if (blocked) return
      if (following && inputs) begin(inputs)
      else startWaiting = true
    },
    stop() {
      if (
        snapshot.status !== 'running' ||
        snapshot.progress?.best === undefined
      )
        return
      stopping = true
      solver.stop()
    },
    cancel() {
      startWaiting = false
      endWork()
      if (snapshot.status === 'running' || snapshot.status === 'stopped')
        enter({ status: 'idle' })
    },
  }
}

const isReady = ({ target, calc, wengines, discsBySlot }: SearchInputs) =>
  !!target &&
  !!calc &&
  !!wengines.length &&
  allDiscSlotKeys.every((slot) => discsBySlot[slot].length)

/** The first reason in order, if anything that matters changed. */
function changedInput(old: SearchInputs, next: SearchInputs) {
  const changed = new Set<StopReason>()
  function compare<K extends InputKey>(key: K) {
    const rule = inputRules[key]
    if (rule && old[key] !== next[key] && !rule.same(old[key], next[key]))
      changed.add(rule.reason)
  }
  for (const key of Object.keys(inputRules) as InputKey[]) compare(key)
  if (changed.has('inventory') && onlyProtectionChanged(old, next)) {
    changed.delete('inventory')
    changed.add('protectedAgents')
  }
  // Saving builds revalidates the config, which copies its arrays.
  if (old.filters !== next.filters)
    for (const group of Object.keys(filterReasons) as FilterGroup[])
      if (!sameJson(filterValues(old, group), filterValues(next, group)))
        changed.add(filterReasons[group])
  return stopReasons.find((reason) => changed.has(reason))
}

/** Whether only pieces of Agents who got or lost protection came or went. */
function onlyProtectionChanged(old: SearchInputs, next: SearchInputs) {
  const isProtected = (
    { protectedAgents }: SearchInputs,
    { location }: { location: CharacterKey | '' }
  ) => !!location && protectedAgents.includes(location)
  const others = (inputs: SearchInputs) =>
    [
      ...inputs.wengines,
      ...allDiscSlotKeys.flatMap((slot) => inputs.discsBySlot[slot]),
    ].filter((piece) => isProtected(old, piece) === isProtected(next, piece))
  const before = others(old)
  const after = others(next)
  return (
    before.length === after.length &&
    after.every((piece, i) => piece === before[i])
  )
}

function sameJson(old: unknown, next: unknown) {
  return JSON.stringify(old) === JSON.stringify(next)
}

// Locks, trash marks and owners don't change what a piece adds to a build. An
// owner can still decide whether the filters allow it.
function samePieces<T extends { id: string }>(
  old: readonly T[],
  next: readonly T[],
  statsChanged: (old: T, next: T) => boolean
) {
  return (
    old.length === next.length &&
    next.every(
      (piece, i) =>
        piece === old[i] ||
        (piece.id === old[i].id && !statsChanged(old[i], piece))
    )
  )
}

const filterValues = ({ filters }: SearchInputs, group: FilterGroup) =>
  filterFields(group).map((field) =>
    field === 'statFilters' ? activeLimits(filters) : filters[field]
  )

const activeLimits = ({ statFilters }: OptConfig) =>
  statFilters.filter(({ disabled }) => !disabled)
