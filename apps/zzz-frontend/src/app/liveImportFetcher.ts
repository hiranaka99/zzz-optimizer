import initial from '@genshin-optimizer/zzz/db/liveImport/examples/01-initial-connection.json'
import { onTestFinished, vi } from 'vitest'

export class Fetcher {
  static sockets: Fetcher[] = []
  onmessage?: (event: { data: unknown }) => void
  onclose?: (event: { code: number }) => void
  closed?: number
  sent: unknown[] = []
  constructor(readonly url: string) {
    Fetcher.sockets.push(this)
  }
  send(data: string) {
    this.sent.push(JSON.parse(data))
  }
  close(code = 1000) {
    this.closed = code
  }
  emit(...messages: unknown[]) {
    for (const message of messages)
      this.onmessage?.({ data: JSON.stringify(message) })
  }
}

export function stubFetcher() {
  vi.stubGlobal('origin', 'http://localhost:4200')
  vi.stubGlobal('WebSocket', Fetcher)
  onTestFinished(() => {
    Fetcher.sockets = []
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
}

export function serverMessages(example: {
  steps: { direction: string; message: unknown }[]
}) {
  return example.steps
    .filter((step) => step.direction === 'server_to_client')
    .map((step) => step.message)
}
export const login = serverMessages(initial)
