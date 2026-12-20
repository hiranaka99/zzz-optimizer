import { toDecimal } from '@genshin-optimizer/common/util'
import type { Preset } from '@genshin-optimizer/game-opt/engine'
import type {
  Candidate,
  CandidateGroup,
  Progress,
  SolverConfig,
} from '@genshin-optimizer/game-opt/solver'
import type { NumTagFree } from '@genshin-optimizer/pando/engine'
import {
  constant,
  detach,
  max,
  prod,
  read,
  sum,
  traverse,
} from '@genshin-optimizer/pando/engine'
import type {
  CharacterKey,
  DiscSetKey,
  DiscSlotKey,
} from '@genshin-optimizer/zzz/consts'
import {
  allDiscSetKeys,
  allDiscSlotKeys,
  allWengineKeys,
  getDiscMainStatVal,
  getDiscSubStatBaseVal,
} from '@genshin-optimizer/zzz/consts'
import type { StatFilter } from '@genshin-optimizer/zzz/db'
import {
  type ICachedDisc,
  type ICachedWengine,
  StatFilterTagToTag,
} from '@genshin-optimizer/zzz/db'
import {
  type Calculator,
  calculatorForCandidates,
  Read,
  type Tag,
} from '@genshin-optimizer/zzz/formula'
import { missingDiscSlot } from './eligibility'
import { rainbowFilter } from './filters'

export { getEligibleEquipment } from './eligibility'

const EPSILON = 1e-7

type Frames = Array<{ tag: Tag; multiplier: number }>

export type CreateSolverConfigArgs = {
  characterKey: CharacterKey
  calc: Calculator
  frames: Frames
  statFilters: Array<Omit<StatFilter, 'disabled'>>
  setFilter2: DiscSetKey[]
  setFilter4: DiscSetKey[]
  wengines: ICachedWengine[]
  discsBySlot: Record<DiscSlotKey, ICachedDisc[]>
  numWorkers: number
  numOfBuilds: number
  setProgress: (progress: Progress) => void
}

type DetachedSolverBase = {
  nodes: NumTagFree[]
  minimum: number[]
  reads: Set<string>
}

// A new calculator represents a new team, its equipment and conditionals.
// Keep only the latest formula per calculator. Filter arrays are re-created
// by database validation, even when saving a result leaves them unchanged.
const lastFormula = new WeakMap<
  Calculator,
  { key: string; base: DetachedSolverBase }
>()

function buildDetachedSolverBase(
  {
    characterKey,
    calc: teamCalc,
    frames,
    statFilters,
    setFilter2,
    setFilter4,
  }: Omit<
    CreateSolverConfigArgs,
    'wengines' | 'discsBySlot' | 'numWorkers' | 'numOfBuilds' | 'setProgress'
  >,
  grouped: boolean
): DetachedSolverBase {
  const calc = calculatorForCandidates(teamCalc, characterKey)
  const key = JSON.stringify([
    characterKey,
    frames,
    statFilters,
    grouped ? null : [setFilter2, setFilter4],
  ])
  const cached = lastFormula.get(calc)
  if (cached?.key === key) return cached.base

  const discSetKeys = new Set(allDiscSetKeys)
  const wengineKeys = new Set(allWengineKeys)
  const undetachedNodes = [
    // optimization target
    sum(
      ...frames.map((frame, i) =>
        prod(
          frame.multiplier,
          new Read(
            {
              src: characterKey,
              ...frame.tag,
            },
            undefined // undefined as 'infer'
          ).with('preset', `preset${i}` as Preset)
        )
      )
    ),
    // stat filters
    ...statFilters.map(({ tag, isMax }) => {
      // only apply src as tag for stat constraint
      const newTag: Tag = {
        ...StatFilterTagToTag(tag),
        src: characterKey,
        preset: 'preset0',
      }
      // Invert max constraints for pruning, undefined as 'infer'
      return isMax
        ? prod(-1, new Read(newTag, undefined))
        : new Read(newTag, undefined)
    }),
    // other calcs (graph, etc) *go in* `nodes.push` below
  ]

  // converts game-specific calc into a more general representation usable by solver.
  // This will be reused across any number of builds
  const nodes = detach(undetachedNodes, calc, (tag: Tag) => {
    // Removes disc and wengine nodes from the opt character, while retaining data from the rest of the team.
    if (tag['src'] !== characterKey) return undefined // Wrong member
    if (tag['et'] !== 'own') return undefined // Not applied (only) to self

    // dyn is added as a layer in `discTagMapNodeEntries`
    // only `initial` stats are in main/subs of discs.
    if (tag['sheet'] === 'dyn' && tag['qt'] === 'initial')
      if (tag.q === 'dmg_') return { q: `${tag.attribute}_dmg_` }
      else return { q: tag['q']! } // Disc stat bonus

    // Disc set counter
    if (tag['q'] === 'count' && discSetKeys.has(tag['sheet'] as any))
      return { q: tag['sheet']! }

    // wengine bonus
    if (
      tag['qt'] === 'wengine' &&
      ['lvl', 'phase', 'modification'].includes(tag['q'] as string)
    )
      return { q: tag['q']! }

    // wengine counter
    if (tag['q'] === 'count' && wengineKeys.has(tag['sheet'] as any))
      return { q: tag['sheet']! }

    return undefined
  })
  // Grouped allocations already enforce both set counts.
  if (!grouped)
    nodes.push(
      // filter2: if not empty, at least one >= 2
      setFilter2.length
        ? max(...setFilter2.map((q) => read({ q }, 'sum')))
        : constant(Number.POSITIVE_INFINITY),
      // filter4: if not empty, at least one >= 4
      setFilter4.length
        ? max(...setFilter4.map((q) => read({ q }, 'sum')))
        : constant(Number.POSITIVE_INFINITY)
      // other calcs (graph, etc)
    )

  const reads = new Set<string>()
  traverse(nodes, (node, visit) => {
    if (node.op === 'read') reads.add(node.tag['q']!)
    node.br.forEach(visit)
    node.x.forEach(visit)
  })
  const base = {
    nodes,
    reads,
    minimum: [
      Number.NEGATIVE_INFINITY, // opt-target itself is also used as a min constraint
      // Invert max constraints for pruning
      ...statFilters.map(({ value, isMax, tag }) => {
        const decimalVal = toDecimal(value, tag.q ?? '')
        return (isMax ? decimalVal * -1 : decimalVal) - EPSILON
      }),
      ...(grouped ? [] : [2, 4]),
    ],
  }
  lastFormula.set(calc, { key, base })
  return base
}

function slotCandidates(
  { wengines, discsBySlot }: CreateSolverConfigArgs,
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

function solverConfigFromBase(
  base: DetachedSolverBase,
  candidates: Candidate<string>[][],
  {
    numWorkers,
    numOfBuilds,
    setProgress,
  }: Pick<CreateSolverConfigArgs, 'numWorkers' | 'numOfBuilds' | 'setProgress'>
): SolverConfig<string> {
  return {
    nodes: base.nodes,
    minimum: [...base.minimum], // each run owns its optimization threshold
    candidates,
    numWorkers,
    topN: numOfBuilds,
    setProgress,
  }
}

export function createSolverConfig(
  args: CreateSolverConfigArgs
): SolverConfig<string> {
  const base = buildDetachedSolverBase(args, false)
  return solverConfigFromBase(base, slotCandidates(args, base.reads), {
    numWorkers: args.numWorkers,
    numOfBuilds: args.numOfBuilds,
    setProgress: args.setProgress,
  })
}

// Orchestrator layer for rainbow / 4:2 batching
export function createOptimizeConfig(
  args: CreateSolverConfigArgs & { allowRainbow: boolean }
): SolverConfig<string> | null {
  if (!args.wengines.length || missingDiscSlot(args.discsBySlot)) return null
  const filter =
    args.allowRainbow && !args.setFilter4.length
      ? undefined
      : rainbowFilter(args)
  if (filter && !filter.length) return null
  const base = buildDetachedSolverBase(args, !args.allowRainbow)
  const cfg = solverConfigFromBase(
    base,
    slotCandidates(args, base.reads, filter),
    args
  )
  if (filter) {
    cfg.filter = filter
    cfg.groupReadKeys = allDiscSetKeys
  }
  const groups = new Map<string, string[]>()
  for (const { id, key, level, modification, phase } of args.wengines) {
    const signature = `${key}:${level}:${modification}:${phase}`
    const copies = groups.get(signature)
    if (copies) copies.push(id)
    else groups.set(signature, [id])
  }
  if (groups.size > 1) cfg.firstSlotGroups = [...groups.values()]
  return cfg
}

function discCandidate(
  disc: ICachedDisc,
  reads: Set<string>
): Candidate<string> {
  const { id, mainStatKey, level, rarity, setKey, substats } = disc
  const candidate = { id } as Candidate<string>
  if (reads.has(mainStatKey))
    candidate[mainStatKey] = getDiscMainStatVal(rarity, mainStatKey, level)
  for (const { key, upgrades } of substats)
    if (key && upgrades && reads.has(key))
      candidate[key] = getDiscSubStatBaseVal(key, rarity) * upgrades
  if (reads.has(setKey)) candidate[setKey] = 1
  return candidate
}

function wengineCandidate(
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
