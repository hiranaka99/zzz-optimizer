import { toDecimal } from '@genshin-optimizer/common/util'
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
import {
  candidateConfig,
  configFromRequest,
  type OptimizeRequest,
} from './request'

export {
  countWenginesBySpecialty,
  getEligibleEquipment,
  getEquipmentFilters,
} from './eligibility'
export { OptimizeRunner } from './runner.mjs'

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
    statFilters,
    grouped ? null : [setFilter2, setFilter4],
  ])
  const cached = lastFormula.get(calc)
  if (cached?.key === key) return cached.base

  const discSetKeys = new Set(allDiscSetKeys)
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
  const search = calculatorForCandidates(calc, characterKey, { keys, fixed })
  const nodes = detach(undetachedNodes, search, (tag: Tag) => {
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

  const base = {
    nodes: deduplicate(nodes, { preserveOrder: true }),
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

// Detach while the calculator is available. The worker needs only plain data,
// and can generate the (much larger) set of groups locally.
export function createOptimizeRequest(
  args: Omit<CreateSolverConfigArgs, 'setProgress'> & { allowRainbow: boolean }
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
  return {
    ty: 'init',
    ...buildDetachedSolverBase(args, !allowRainbow),
    wengines,
    discsBySlot,
    setFilter2,
    setFilter4,
    allowRainbow,
    numWorkers,
    numOfBuilds,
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
