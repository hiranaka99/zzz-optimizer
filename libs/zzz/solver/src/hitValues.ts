import { compile } from '@genshin-optimizer/pando/engine'
import { allDiscSlotKeys } from '@genshin-optimizer/zzz/consts'
import { buildDetachedSolverBase, type createOptimizeRequest } from './config'
import {
  discStats,
  readStats,
  type SolvedBuild,
  wengineCandidate,
} from './request'

/**
 * Prepares the `hitFrames` of a search, to say afterwards what each of them adds to
 * the score of a build it found. The formulas are those of the search, which
 * prepares them only once.
 * @returns undefined if the search has none
 */
export function createHitScorer(
  args: Parameters<typeof createOptimizeRequest>[0]
): ((build: SolvedBuild) => number[]) | undefined {
  const { hitNodes } = buildDetachedSolverBase(args, !args.allowRainbow)
  if (!hitNodes) return undefined
  const { wengines, discsBySlot } = args
  let evaluate: ReturnType<typeof compile> | undefined
  const reads = readStats(hitNodes)
  return ({ wengineId, discIds }) => {
    evaluate ??= compile(hitNodes, 'q', 1 + allDiscSlotKeys.length)
    const wengine = wengines.find(({ id }) => id === wengineId)
    return evaluate([
      wengine ? wengineCandidate(wengine, reads) : {},
      ...allDiscSlotKeys.map((slot) => {
        const disc = discsBySlot[slot].find(({ id }) => id === discIds[slot])
        return disc ? discStats(disc, reads) : {}
      }),
    ])
  }
}
