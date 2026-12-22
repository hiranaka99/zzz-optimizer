import type { Progress } from '@genshin-optimizer/game-opt/solver'
import {
  allDiscSlotKeys,
  type CharacterKey,
} from '@genshin-optimizer/zzz/consts'
import {
  type critModeKey,
  discStatsChanged,
  type FilterGroup,
  type FormulaRef,
  filterFields,
  type ICachedDisc,
  type ICachedWengine,
  type OptConfig,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import type { Calculator, Tag } from '@genshin-optimizer/zzz/formula'
import type {
  BuildSolver,
  BuildSolverArgs,
  LimitCheck,
} from '@genshin-optimizer/zzz/solver'

/**
 * What a running Search can be stopped by, other than Cancel. When one edit
 * changes several inputs, the first one here is named. The number of workers
 * comes last, so it is only named when nothing that affects the answer changed.
 */
const stopReasons = [
  'hitMode',
  'target',
  'statLimits',
  'wengineFilters',
  'discFilters',
  'buildLimit',
  'setup',
  'inventory',
  'workers',
] as const
export type StopReason = (typeof stopReasons)[number]

export type SearchInputs = {
  hitMode: critModeKey | undefined
  /** Missing until a hit is chosen, and while the chosen one is inactive. */
  target: Tag | undefined
  optConfigId: string
  filters: OptConfig
  /**
   * Compared by identity. Replaced when anything `calc` holds changes, except
   * for the Agent's own gear, which every candidate build replaces anyway.
   */
  team: unknown
  /** The pieces that the filters allow, in inventory order, which breaks ties. */
  wengines: BuildSolverArgs['wengines']
  discsBySlot: BuildSolverArgs['discsBySlot']
  numWorkers: number
  calc: Calculator | null | undefined
  /** Saved with the builds, to name what they were scored on. */
  targetRef: FormulaRef | undefined
  targetLabel: () => string | undefined
}

/** Every input needs an entry here. Justify each `undefined`. */
const inputReasons = {
  hitMode: 'hitMode',
  target: 'target',
  optConfigId: 'setup',
  team: 'setup',
  wengines: 'inventory',
  discsBySlot: 'inventory',
  numWorkers: 'workers',
  // `team` stands for it, without the Agent's own gear.
  calc: undefined,
  // They only describe `target`.
  targetRef: undefined,
  targetLabel: undefined,
} satisfies Record<
  Exclude<keyof SearchInputs, 'filters'>,
  StopReason | undefined
>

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
  failure?: 'searchStartFailed' | 'searchFailed' | 'searchSaveFailed'
  results?: { count: number; computed: number; skipped: number }
  /** Whether the results are what the same Search would still find now. */
  current: boolean
  /** Which stat limits rule out every build, when a Search found none. */
  limits?: LimitCheck[] | 'checking'
  /** Whether a Search can start. Unknown while there are no inputs. */
  ready?: boolean
}

/** One Agent's Search. It decides what stops it and when results are current. */
export type Search = {
  /**
   * Takes the inputs as they are now. Unchanged ones have no effect, so this
   * can be called on every render. Pass `undefined` while they aren't followed.
   */
  setInputs(inputs: SearchInputs | undefined): void
  /** Without inputs, the start waits for the next ones. */
  start(): void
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
  let startWaiting = false
  /** Owns the solver, from the start of a Search or a check until its end. */
  let work: symbol | undefined
  let savedList: ReturnType<typeof getSavedList>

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
      failure: undefined,
      results: undefined,
      limits: undefined,
      current: state.status === 'finished',
      ...state,
    })

  function endWork() {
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
    if (running) enter({ status: 'stopped', stopped: reason })
    else if (reason !== 'workers') update({ current: false })
  }

  async function run(used: SearchInputs) {
    const { calc, target, filters, optConfigId } = used
    if (!calc || !target || !isReady(used)) return
    // Take ownership before yielding for paint, while nothing is solving yet.
    const own = Symbol()
    work = own
    enter({ status: 'running' })
    // Rich sheet titles can depend on the squad, so read the name right away.
    const targetLabel = used.targetLabel()
    const args: BuildSolverArgs = {
      characterKey,
      calc,
      target,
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
    } catch {
      if (work !== own) return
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
    let saved = false
    try {
      saved = database.optConfigs.newOrSetGeneratedBuildList(optConfigId, {
        builds,
        buildDate: Date.now(),
        target: used.targetRef,
        targetLabel,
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
    const results = { count: builds.length, computed, skipped }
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
        update({ ready: undefined })
        return
      }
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
      run(next)
    },
    start() {
      if (snapshot.status === 'running') return
      if (work) endWork()
      enter({ status: 'idle' })
      if (following && inputs) run(inputs)
      else startWaiting = true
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

/** Named by the first of its reasons, if anything that matters changed. */
function changedInput(old: SearchInputs, next: SearchInputs) {
  const changed = new Set<StopReason>()
  for (const [key, reason] of Object.entries(inputReasons) as [
    keyof typeof inputReasons,
    StopReason | undefined,
  ][])
    if (reason && !sameInput(key, old, next)) changed.add(reason)
  // Saving builds revalidates the config, which copies its arrays.
  if (old.filters !== next.filters)
    for (const group of Object.keys(filterReasons) as FilterGroup[])
      if (!sameJson(filterValues(old, group), filterValues(next, group)))
        changed.add(filterReasons[group])
  return stopReasons.find((reason) => changed.has(reason))
}

function sameInput(
  key: keyof typeof inputReasons,
  old: SearchInputs,
  next: SearchInputs
) {
  if (old[key] === next[key]) return true
  switch (key) {
    case 'target':
      return sameJson(old.target, next.target)
    case 'wengines':
      return samePieces(old.wengines, next.wengines, sameWengine)
    case 'discsBySlot':
      return allDiscSlotKeys.every((slot) =>
        samePieces(old.discsBySlot[slot], next.discsBySlot[slot], sameDisc)
      )
    default:
      return false
  }
}

const sameJson = (old: unknown, next: unknown) =>
  JSON.stringify(old) === JSON.stringify(next)

const filterValues = ({ filters }: SearchInputs, group: FilterGroup) =>
  filterFields(group).map((field) =>
    field === 'statFilters' ? activeLimits(filters) : filters[field]
  )

const activeLimits = ({ statFilters }: OptConfig) =>
  statFilters.filter(({ disabled }) => !disabled)

const samePieces = <T>(
  old: readonly T[],
  next: readonly T[],
  same: (old: T, next: T) => boolean
) =>
  old === next ||
  (old.length === next.length &&
    next.every((piece, i) => piece === old[i] || same(old[i], piece)))

// Locks, trash marks and owners don't change what a piece adds to a build. An
// owner can still decide whether the filters allow it.
const sameDisc = (old: ICachedDisc, disc: ICachedDisc) =>
  disc.id === old.id && !discStatsChanged(old, disc)

const sameWengine = (old: ICachedWengine, wengine: ICachedWengine) =>
  wengine.id === old.id &&
  wengine.key === old.key &&
  wengine.level === old.level &&
  wengine.modification === old.modification &&
  wengine.phase === old.phase
