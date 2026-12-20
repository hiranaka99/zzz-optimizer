import {
  type BuildResult,
  type Progress,
  Solver,
} from '@genshin-optimizer/game-opt/solver'
import { configFromRequest, type OptimizeRequest } from './request'

export type OptimizeResponse =
  | ({ ty: 'progress' } & Progress)
  | { ty: 'result'; builds: BuildResult<string>[] }
  | { ty: 'err'; msg: string }

declare function postMessage(response: OptimizeResponse): void

onmessage = async ({ data }: MessageEvent<OptimizeRequest>) => {
  try {
    const config = configFromRequest(data, (progress) =>
      postMessage({ ty: 'progress', ...progress })
    )
    const builds = config ? await new Solver(config).results : []
    postMessage({ ty: 'result', builds })
  } catch (error) {
    postMessage({ ty: 'err', msg: String(error) })
  }
}
