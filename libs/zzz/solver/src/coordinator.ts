import {
  type BuildResult,
  type Progress,
  Solver,
} from '@genshin-optimizer/game-opt/solver'
import { configFromRequest, type OptimizeRequest } from './request'

/** Asks for the best builds so far. Does nothing once the search ended. */
export type StopRequest = { ty: 'stop' }

export type OptimizeResponse =
  | ({ ty: 'progress' } & Progress)
  | { ty: 'result'; builds: BuildResult<string>[] }
  | { ty: 'err'; msg: string }

declare function postMessage(response: OptimizeResponse): void

let solver: Solver<string> | undefined

onmessage = async ({ data }: MessageEvent<OptimizeRequest | StopRequest>) => {
  if (data.ty === 'stop') {
    solver?.stop()
    return
  }
  try {
    const config = configFromRequest(data, (progress) =>
      postMessage({ ty: 'progress', ...progress })
    )
    solver = config ? new Solver(config) : undefined
    const builds = (await solver?.results) ?? []
    solver = undefined
    postMessage({ ty: 'result', builds })
  } catch (error) {
    solver = undefined
    postMessage({ ty: 'err', msg: String(error) })
  }
}
