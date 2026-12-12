import type { BuildResult, Progress, Work } from './common.js'
import { Worker, type WorkerConfig } from './worker.js'

declare function postMessage(res: Response): void

export type Command = InitMsg | ConfigMsg | AddWorkMsg | ReqWorkMsg
export type Response = AddWorkMsg | ProgressMsg | ErrMsg

/** initialize the worker for a specific optimization problem */
export type InitMsg = { ty: 'init' } & WorkerConfig
/** update opt target threshold */
export type ConfigMsg = { ty: 'config'; threshold: number }
/** submitting works */
export type AddWorkMsg = { ty: 'add'; works: Work[] }
/** requesting unperformed works. The worker can retain up to `maxKeep` builds */
export type ReqWorkMsg = { ty: 'work?'; maxKeep: number }
/** progress report */
export type ProgressMsg = {
  ty: 'progress'
  builds: BuildResult[]
  idle: boolean
} & Progress
/** error message */
export type ErrMsg = { ty: 'err'; msg: string }

onmessage = async ({ data }: MessageEvent<Command>) => {
  try {
    const res = await processMsg(data)
    if (res) postMessage(res)
  } catch (error) {
    postMessage({ ty: 'err', msg: `${error}` })
  }
}

let worker: Worker
async function processMsg(msg: Command): Promise<Response | undefined> {
  switch (msg.ty) {
    case 'init':
      if (worker) throw new Error('already initialized')
      worker = new Worker(msg)
      return { ty: 'progress', idle: true, ...worker.resetProgress() } // ready
    case 'config':
      worker.setOptThreshold(msg.threshold)
      return
    case 'work?': {
      const works = worker.steal(msg.maxKeep)
      return works.length ? { ty: 'add', works } : undefined
    }
    case 'add':
      worker.add(msg.works)
      return processAllWorks()
  }
}

const sliceMs = 16
let running = false
async function processAllWorks(): Promise<Response | undefined> {
  if (running) return // only one runner at a time
  running = true
  let channel: MessageChannel | undefined
  try {
    while (worker.hasWork()) {
      const deadline = performance.now() + sliceMs
      do {
        worker.compute()
      } while (worker.hasWork() && performance.now() < deadline)
      if (!worker.hasWork()) break
      postMessage({ ty: 'progress', idle: false, ...worker.resetProgress() })

      // Let config and steal messages run without the nested timer clamp.
      const { port1, port2 } = (channel ??= new MessageChannel())
      await new Promise<void>((resume) => {
        port1.onmessage = () => resume()
        port2.postMessage(null)
      })
    }
    return { ty: 'progress', idle: true, ...worker.resetProgress() }
  } finally {
    channel?.port1.close()
    channel?.port2.close()
    running = false
  }
}
