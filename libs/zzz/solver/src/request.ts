import { objKeyMap } from '@genshin-optimizer/common/util'
import type {
  BuildResult,
  Candidate,
  CandidateGroup,
  SolverConfig,
} from '@genshin-optimizer/game-opt/solver'
import { traverse } from '@genshin-optimizer/pando/engine'
import {
  allDiscSetKeys,
  allDiscSlotKeys,
  type DiscSlotKey,
  getDiscMainStatVal,
  getDiscSubStatBaseVal,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc, ICachedWengine } from '@genshin-optimizer/zzz/db'
import type { CreateSolverConfigArgs } from './config'
import type { DiscStats } from './discRolls'
import { rainbowFilter } from './filters'

export type OptimizeRequest = Pick<
  CreateSolverConfigArgs,
  | 'wengines'
  | 'discsBySlot'
  | 'setFilter2'
  | 'setFilter4'
  | 'numWorkers'
  | 'numOfBuilds'
> &
  Pick<SolverConfig<string>, 'nodes' | 'minimum'> & {
    ty: 'init'
    allowRainbow: boolean
  }

export function configFromRequest(
  request: OptimizeRequest,
  setProgress: CreateSolverConfigArgs['setProgress']
): SolverConfig<string> | null {
  const filter =
    request.allowRainbow && !request.setFilter4.length
      ? undefined
      : rainbowFilter(request)
  if (filter && !filter.length) return null
  const cfg = candidateConfig(request, setProgress, filter)
  if (filter) {
    cfg.filter = filter
    cfg.partitionedFilter = request.allowRainbow
    cfg.groupReadKeys = allDiscSetKeys
    if (filter.some((g) => g.different)) {
      const sets = new Map<string, number>()
      for (const slot of allDiscSlotKeys)
        for (const disc of request.discsBySlot[slot])
          sets.set(disc.id, allDiscSetKeys.indexOf(disc.setKey))
      cfg.setIds = sets
    }
  }
  const groups = wengineGroups(request.wengines)
  if (groups.length > 1)
    cfg.firstSlotGroups = groups.map((group) =>
      group.map((i) => request.wengines[i].id)
    )
  // Ordinary 4+2 groups already fix every set count.
  if (!filter || cfg.firstSlotGroups) cfg.setBudget = { keys: allDiscSetKeys }
  return cfg
}

/** Original slot ranks, even when identical copies are separated. */
export function wengineGroups(wengines: OptimizeRequest['wengines']) {
  const groups = new Map<string, number[]>()
  for (const [
    rank,
    { key, level, modification, phase },
  ] of wengines.entries()) {
    const signature = `${key}:${level}:${modification}:${phase}`
    const copies = groups.get(signature)
    if (copies) copies.push(rank)
    else groups.set(signature, [rank])
  }
  return [...groups.values()]
}

export function candidateConfig(
  request: OptimizeRequest,
  setProgress: CreateSolverConfigArgs['setProgress'],
  filter?: CandidateGroup<string>[]
): SolverConfig<string> {
  const { nodes, minimum, numWorkers, numOfBuilds } = request
  return {
    nodes,
    minimum: [...minimum],
    candidates: slotCandidates(request, readStats(nodes), filter),
    numWorkers,
    topN: numOfBuilds,
    setProgress,
  }
}

/** The stats and set counts that detached formulas still read. */
export function readStats(nodes: OptimizeRequest['nodes']) {
  const reads = new Set<string>()
  traverse(nodes, (node, visit) => {
    if (node.op === 'read') reads.add(node.tag['q']!)
    node.br.forEach(visit)
    node.x.forEach(visit)
  })
  return reads
}

function slotCandidates(
  { wengines, discsBySlot }: OptimizeRequest,
  reads: Set<string>,
  filter?: CandidateGroup<string>[]
): Candidate<string>[][] {
  return [
    wengines.map((engine) => wengineCandidate(engine, reads)),
    ...allDiscSlotKeys.map((slot, i) => {
      let discs = discsBySlot[slot]
      if (filter) {
        const eligible = new Set<string>()
        // The same slot list can participate in thousands of allocations.
        for (const list of new Set(filter.map((group) => group[i + 1])))
          for (const id of list) eligible.add(id)
        discs = discs.filter(({ id }) => eligible.has(id))
      }
      return discs.map((disc) => discCandidate(disc, reads))
    }),
  ]
}

export type SolvedBuild = {
  wengineId: string
  discIds: Record<DiscSlotKey, string>
  value: number
  /** What each of the requested `hitFrames` adds to `value` */
  hitValues?: number[]
  /** What it has of the requested `secondStat` */
  secondValue?: number
}

/** Reads the IDs back in the order `slotCandidates` lists the slots. */
export function decodeBuild({
  ids: [wengineId, ...discs],
  value,
}: BuildResult<string>): SolvedBuild {
  return {
    wengineId,
    discIds: objKeyMap(allDiscSlotKeys, (_slot, index) => discs[index]),
    value,
  }
}

export function discCandidate(
  disc: ICachedDisc,
  reads: Set<string>
): Candidate<string> {
  return { id: disc.id, ...discStats(disc, reads) } as Candidate<string>
}

export function discStats(
  { mainStatKey, level, rarity, setKey, substats }: DiscStats,
  reads: Set<string>
) {
  const candidate: Record<string, number> = {}
  if (reads.has(mainStatKey))
    candidate[mainStatKey] = getDiscMainStatVal(rarity, mainStatKey, level)
  for (const { key, upgrades } of substats)
    if (key && upgrades && reads.has(key))
      candidate[key] = getDiscSubStatBaseVal(key, rarity) * upgrades
  if (reads.has(setKey)) candidate[setKey] = 1
  return candidate
}

/** What a W-Engine adds to each of the `reads`. */
export function wengineCandidate(
  wengine: ICachedWengine,
  reads: Set<string>
): Candidate<string> {
  const { id, key, level: lvl, modification, phase } = wengine
  const candidate = { id } as Candidate<string>
  if (reads.has('lvl')) candidate['lvl'] = lvl
  if (reads.has('modification')) candidate['modification'] = modification
  if (reads.has('phase')) candidate['phase'] = phase
  if (reads.has(key)) candidate[key] = 1
  return candidate
}
