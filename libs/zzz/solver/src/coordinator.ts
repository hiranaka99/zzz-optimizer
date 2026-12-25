import {
  type BuildResult,
  type Progress,
  Solver,
  WorkerLoadError,
} from '@genshin-optimizer/game-opt/solver'
import { configFromRequest, type OptimizeRequest } from './request'

/** Asks for the best builds so far. Does nothing once the search ended. */
export type StopRequest = { ty: 'stop' }

export type OptimizeResponse =
  | ({ ty: 'progress' } & Progress)
  | { ty: 'result'; builds: BuildResult<string>[] }
  | { ty: 'err'; msg: string; load?: true }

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
    const load =
      error instanceof WorkerLoadError ||
      (error instanceof Error && error.name === 'WorkerLoadError')
    postMessage({
      ty: 'err',
      msg: error instanceof Error ? error.message : String(error),
      ...(load && { load: true }),
    })
  }
}
