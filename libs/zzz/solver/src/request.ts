import type {
  Candidate,
  SolverConfig,
} from '@genshin-optimizer/game-opt/solver'
import {
  allDiscSetKeys,
  allDiscSlotKeys,
  type DiscSubStatKey,
  getDiscMainStatVal,
  getDiscSubStatBaseVal,
} from '@genshin-optimizer/zzz/consts'
import type { ICachedDisc, ICachedWengine } from '@genshin-optimizer/zzz/db'
import { rainbowFilter } from './filters'
import type { CreateSolverConfigArgs } from './index'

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
  const { nodes, minimum, numWorkers, numOfBuilds, wengines, discsBySlot } =
    request
  const filter = request.allowRainbow ? undefined : rainbowFilter(request)
  if (filter && !filter.length) return null
  return {
    nodes,
    minimum: [...minimum],
    candidates: [
      wengines.map(wengineCandidate),
      ...allDiscSlotKeys.map((slot) => discsBySlot[slot].map(discCandidate)),
    ],
    numWorkers,
    topN: numOfBuilds,
    setProgress,
    ...(filter && { filter, groupReadKeys: allDiscSetKeys }),
  }
}
function discCandidate(disc: ICachedDisc): Candidate<string> {
  const { id, mainStatKey, level, rarity, setKey, substats } = disc
  return {
    id: id as any,
    [mainStatKey]: getDiscMainStatVal(rarity, mainStatKey, level),
    ...Object.fromEntries(
      substats
        .filter(
          (sub): sub is typeof sub & { key: DiscSubStatKey } =>
            !!sub.key && !!sub.upgrades
        )
        .map(({ key, upgrades }) => [
          key,
          getDiscSubStatBaseVal(key, rarity) * upgrades,
        ])
    ),
    [setKey]: 1,
  }
}

function wengineCandidate(wengine: ICachedWengine): Candidate<string> {
  const { id, key, level: lvl, modification, phase } = wengine
  return {
    id: id as any,
    lvl,
    modification,
    phase,
    [key]: 1,
  }
}
