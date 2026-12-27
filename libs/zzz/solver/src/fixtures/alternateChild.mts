import type { OptimizeResponse, StopRequest } from '../coordinator.js'
import type { OptimizeRequest } from '../request.js'

declare function postMessage(response: OptimizeResponse): void

// Keep searching until Stop, so the test can interrupt a running Search.
onmessage = ({ data }: MessageEvent<OptimizeRequest | StopRequest>) => {
  if (data.ty === 'stop') {
    postMessage({
      ty: 'result',
      builds: [{ ids: ['engine', ...'abcdef'], value: 42 }],
    })
  } else {
    postMessage({
      ty: 'progress',
      computed: 1,
      failed: 0,
      skipped: 0,
      remaining: 1,
      total: 2,
      best: 42,
    })
  }
}
