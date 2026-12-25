import type { Preset } from '@genshin-optimizer/game-opt/engine'
import type { Progress, SolverConfig } from '@genshin-optimizer/game-opt/solver'
import type { NumTagFree } from '@genshin-optimizer/pando/engine'
import {
  constant,
  deduplicate,
  detach,
  max,
  prod,
  read,
  sum,
} from '@genshin-optimizer/pando/engine'
import type {
  CharacterKey,
  DiscSetKey,
  DiscSlotKey,
} from '@genshin-optimizer/zzz/consts'
import { allDiscSetKeys, allWengineKeys } from '@genshin-optimizer/zzz/consts'
import type { StatFilter, StatFilterTag } from '@genshin-optimizer/zzz/db'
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
import {
  candidateConfig,
  configFromRequest,
  type OptimizeRequest,
} from './request'
import { limitMinimum } from './tolerance'

/** One term of what a search maximizes. */
export type TargetFrame = {
  tag: Tag
  multiplier: number
  /**
   * Whose settings it reads, `preset0` by default. Frames with the same settings
   * should share a preset: then they share formulas, which is faster.
   */
  preset?: Preset
}

export type CreateSolverConfigArgs = {
  characterKey: CharacterKey
  calc: Calculator
  /** The score is the total of these, each times its multiplier. */
  frames: readonly TargetFrame[]
  /**
   * Terms of the score to also prepare one by one, see `hitNodes`. A missing
   * one adds nothing.
   */
  hitFrames?: readonly (TargetFrame | undefined)[]
  /** Decides between builds that score the same, see `createSecondRequest`. */
  secondStat?: StatFilterTag | undefined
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
  /** What each of `hitFrames` adds to the score. The search itself has no use for it. */
  hitNodes?: NumTagFree[]
  /** The `secondStat`. The search for the best score has no use for it either. */
  secondNode?: NumTagFree
}

// A new calculator represents a new team, its equipment and conditionals.
// Keep only the latest formula per calculator. Filter arrays are re-created
// by database validation, even when saving a result leaves them unchanged.
const lastFormula = new WeakMap<
  Calculator,
  { key: string; base: DetachedSolverBase }
>()

export function buildDetachedSolverBase(
  {
    characterKey,
    calc: teamCalc,
    frames,
    hitFrames,
    secondStat,
    statFilters,
    wengines,
    setFilter2,
    setFilter4,
  }: Omit<
    CreateSolverConfigArgs,
    'discsBySlot' | 'numWorkers' | 'numOfBuilds' | 'setProgress'
  >,
  grouped: boolean
): DetachedSolverBase {
  const calc = calculatorForCandidates(teamCalc, characterKey)
  const wengineKeys = new Set(wengines.map(({ key }) => key))
  const keys = allWengineKeys.filter((key) => wengineKeys.has(key))
  const first = wengines[0]
  const fixed =
    first &&
    wengines.every(
      (w) =>
        w.key === first.key &&
        w.level === first.level &&
        w.modification === first.modification &&
        w.phase === first.phase
    )
      ? first
      : undefined
  const key = JSON.stringify([
    characterKey,
    keys,
    fixed && [fixed.key, fixed.level, fixed.modification, fixed.phase],
    frames,
    hitFrames,
    secondStat,
    statFilters,
    grouped ? null : [setFilter2, setFilter4],
  ])
  const cached = lastFormula.get(calc)
  if (cached?.key === key) return cached.base

  const discSetKeys = new Set(allDiscSetKeys)
  const term = (frame: TargetFrame) =>
    prod(
      frame.multiplier,
      new Read(
        {
          src: characterKey,
          ...frame.tag,
        },
        undefined // undefined as 'infer'
      ).with('preset', frame.preset ?? 'preset0')
    )
  // only apply src as tag for stats, undefined as 'infer'
  const stat = (tag: StatFilterTag) =>
    new Read(
      { ...StatFilterTagToTag(tag), src: characterKey, preset: 'preset0' },
      undefined
    )
  const undetachedNodes = [
    // optimization target
    sum(...frames.map(term)),
    // stat filters. Invert max constraints for pruning
    ...statFilters.map(({ tag, isMax }) =>
      isMax ? prod(-1, stat(tag)) : stat(tag)
    ),
    // other calcs (graph, etc) *go in* `nodes.push` below
  ]

  // converts game-specific calc into a more general representation usable by solver.
  // This will be reused across any number of builds
  const search = calculatorForCandidates(calc, characterKey, { keys, fixed })
  const dynamicTag = (tag: Tag) => {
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

    if (fixed) return undefined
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
  }
  // Together, as the hits share nearly all of their formulas with the target.
  const detached = detach(
    [
      ...undetachedNodes,
      ...(hitFrames ?? []).map((frame) => (frame ? term(frame) : constant(0))),
      ...(secondStat ? [stat(secondStat)] : []),
    ],
    search,
    dynamicTag
  )
  const nodes = detached.slice(0, undetachedNodes.length)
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

  const count = nodes.length
  const unique = deduplicate(
    [...nodes, ...detached.slice(undetachedNodes.length)],
    { preserveOrder: true }
  )
  const base = {
    nodes: unique.slice(0, count),
    ...(hitFrames && {
      hitNodes: unique.slice(count, count + hitFrames.length),
    }),
    ...(secondStat && { secondNode: unique.at(-1)! }),
    minimum: [
      Number.NEGATIVE_INFINITY, // opt-target itself is also used as a min constraint
      // Invert max constraints for pruning
      ...statFilters.map(limitMinimum),
      ...(grouped ? [] : [2, 4]),
    ],
  }
  lastFormula.set(calc, { key, base })
  return base
}

/** A search as it is asked for, before any of it is prepared. */
export type OptimizeRequestArgs = Omit<
  CreateSolverConfigArgs,
  'setProgress'
> & { allowRainbow: boolean }

// Detach while the calculator is available. The worker needs only plain data,
// and can generate the (much larger) set of groups locally.
export function createOptimizeRequest(
  args: OptimizeRequestArgs
): OptimizeRequest {
  const {
    wengines,
    discsBySlot,
    setFilter2,
    setFilter4,
    allowRainbow,
    numWorkers,
    numOfBuilds,
  } = args
  const { nodes, minimum } = buildDetachedSolverBase(args, !allowRainbow)
  return {
    ty: 'init',
    nodes,
    minimum,
    wengines,
    discsBySlot,
    setFilter2,
    setFilter4,
    allowRainbow,
    numWorkers,
    numOfBuilds,
  }
}

/**
 * The search for the builds with the most of the `secondStat`, among those that
 * reach a score. The score takes the place of a limit, next to those that the
 * search for the best score has. Both use the same formulas.
 * @param score The least that a build must score
 * @param second The least it must have of the stat, if better builds are known
 */
export function createSecondRequest(
  args: OptimizeRequestArgs,
  score: number,
  second = Number.NEGATIVE_INFINITY
): OptimizeRequest {
  const request = createOptimizeRequest(args)
  const { secondNode } = buildDetachedSolverBase(args, !args.allowRainbow)
  const [scoreNode, ...nodes] = request.nodes
  const [_, ...minimum] = request.minimum
  return {
    ...request,
    nodes: [secondNode!, scoreNode, ...nodes],
    minimum: [second, score, ...minimum],
  }
}

export function createSolverConfig(
  args: CreateSolverConfigArgs
): SolverConfig<string> {
  return candidateConfig(
    createOptimizeRequest({ ...args, allowRainbow: true }),
    args.setProgress
  )
}

export function createOptimizeConfig(
  args: CreateSolverConfigArgs & { allowRainbow: boolean }
): SolverConfig<string> | null {
  if (!args.wengines.length || missingDiscSlot(args.discsBySlot)) return null
  return configFromRequest(createOptimizeRequest(args), args.setProgress)
}
