import type { OptimizeResponse, StopRequest } from '../coordinator.js'
import type { OptimizeRequest } from '../request.js'

declare function postMessage(response: OptimizeResponse): void

const child = new Worker(new URL('./alternateChild.mts', import.meta.url), {
  type: 'module',
})
child.onmessage = ({ data }) => postMessage(data)

onmessage = ({ data }: MessageEvent<OptimizeRequest | StopRequest>) => {
  child.postMessage(data)
}
