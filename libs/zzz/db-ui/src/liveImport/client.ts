import {
  isOutdated,
  type LiveSnapshot,
  trackInventory,
} from '@genshin-optimizer/zzz/db'
import {
  type CaptureStatus,
  decodeFrame,
  type LiveAccountData,
  type LiveDelta,
} from './wire'

/** The latest of each part of the account data that arrived since login. */
export type ReceivedAccountData = {
  accountId: string
  data: LiveAccountData['data']
}

/**
 * ZZZ-Fetcher lists what it offers beyond the first version in the build
 * metadata of its own. Older ones close the connection on a request that they
 * don't know.
 */
function offersAccountData(serverVersion: string) {
  return !!serverVersion.split('+')[1]?.split('.').includes('account-data')
}

export type LiveImportState = {
  status:
    | 'off'
    | 'connecting'
    | 'waitingForLogin'
    | 'waitingForInventory'
    | 'reviewRequired'
    | 'paused'
    | 'live'
    | 'invalidMessage'
    | 'resyncing'
    | 'outOfDate'
    | 'standby'
    | 'disconnected'
    | 'incompatible'
    | 'unsupported'
    | 'unverifiable'
    | 'outdatedTab'
  activeOrigin?: string
  snapshot?: LiveSnapshot
  /** Sequence that supplied each row of a folded snapshot. */
  receivedAt?: ReadonlyMap<string, number>
}

export function connectLiveImport(
  origin: string,
  publish: (state: LiveImportState) => void,
  onDelta?: (changes: LiveDelta, current: () => LiveImportState) => boolean,
  onAccountData?: (received: ReceivedAccountData) => void
) {
  // Keep only the run cursor across sockets. Each connection must obtain a
  // lease, ready status and a complete snapshot before publishing inventory.
  let runId: string | undefined
  let accountId: string | undefined
  let session = 0
  let minimumSeq = 0
  let accountData: LiveAccountData['data'] | undefined
  let blocked: 'outOfDate' | 'unverifiable' | undefined
  let current: WebSocket | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  function resetCapture(id: number) {
    session = id
    accountId = undefined
    blocked = undefined
    minimumSeq = 0
    accountData = undefined
  }

  function retry() {
    timer = setTimeout(connect, 3000)
    publish({ status: 'disconnected' })
  }

  function connect() {
    // ZZZ-Fetcher serves one tab at a time. Leave it to the newer one.
    if (isOutdated()) return
    publish({ status: 'connecting' })
    let socket: WebSocket
    try {
      socket = new WebSocket('ws://127.0.0.1:23314/ws')
    } catch {
      return retry()
    }
    current = socket
    let active = false
    let clientId: string | undefined
    let ready = false
    let resyncing = false
    let snapshot: ReturnType<typeof trackInventory> | undefined

    function invalid(code = 4001) {
      current = undefined
      publish({ status: code === 4000 ? 'incompatible' : 'invalidMessage' })
      try {
        socket.close(code)
      } catch {
        // Browsers restrict scripted close codes (notably 1003 for binary frames).
        socket.close()
      }
    }

    socket.onclose = ({ code }) => {
      if (current !== socket) return
      current = undefined
      if (code === 4000) return publish({ status: 'incompatible' })
      if (code === 4001 || code === 1003)
        return publish({ status: 'invalidMessage' })
      retry()
    }
    socket.onmessage = ({ data }) => {
      if (current !== socket) return
      const message = decodeFrame(data)
      if (typeof message === 'number') return invalid(message)
      if (message.type === 'pong') return
      if (message.type === 'error') {
        if (message.code === 'incompatible_version') return invalid(4000)
        if (
          message.fatal ||
          message.code === 'invalid_message' ||
          message.code === 'internal_error'
        )
          return invalid()
        if (!active) return
        if (message.code === 'not_active_tab') {
          active = false
          snapshot = undefined
          return publish({ status: 'standby' })
        }
        blocked ??= 'outOfDate'
        return publish({ status: blocked })
      }
      if (message.type === 'hello') {
        if (clientId) return invalid()
        clientId = message.clientId
        if (runId !== message.runId) resetCapture(0)
        runId = message.runId
        if (onAccountData && offersAccountData(message.serverVersion))
          socket.send(
            JSON.stringify({
              protocolVersion: 1,
              type: 'account_data_request',
              runId,
            })
          )
        return
      }
      if (!clientId || message.runId !== runId) return invalid()
      if (message.type === 'lease') {
        active = message.role === 'active'
        if (
          active &&
          (message.activeClientId !== clientId ||
            message.activeOrigin !== origin)
        )
          return invalid()
        snapshot = undefined
        resyncing = false
        if (!active)
          publish({ status: 'standby', activeOrigin: message.activeOrigin })
        else publish({ status: blocked ?? 'waitingForInventory' })
        return
      }
      if (message.captureSession < session) return
      if (message.captureSession > session) {
        resetCapture(message.captureSession)
        snapshot = undefined
        ready = false
        resyncing = false
        if (active && message.type !== 'status')
          publish({ status: 'waitingForInventory' })
      }
      // This doesn't need the complete inventory that a blocked capture lacks.
      if (message.type === 'account_data') return receiveAccountData(message)
      if (blocked) return
      if (message.type === 'status') return updateStatus(message)
      receiveInventory(message)
    }

    function updateStatus(message: CaptureStatus) {
      if (message.state === 'out_of_date') blocked = 'outOfDate'
      if (message.state === 'unverifiable_account') blocked = 'unverifiable'
      if ('account' in message && message.account?.status === 'verified') {
        if (accountId && accountId !== message.account.id) return invalid()
        accountId = message.account.id
      }
      if (message.state === 'ready') {
        ready = true
        minimumSeq = Math.max(minimumSeq, message.latestSeq)
        if (snapshot && snapshot.seq >= minimumSeq) return
      } else {
        snapshot = undefined
        ready = false
      }
      if (!active) return
      publish({
        status:
          blocked ??
          (message.state === 'waiting_for_login'
            ? 'waitingForLogin'
            : 'waitingForInventory'),
      })
    }

    function receiveAccountData({ account, data }: LiveAccountData) {
      if (!active) return
      accountId ??= account.id
      if (account.id !== accountId) return invalid()
      accountData = { ...accountData, ...data }
      onAccountData?.({ accountId, data: accountData })
    }

    function receiveInventory(message: LiveSnapshot | LiveDelta) {
      if (!active || !ready || message.seq < minimumSeq) return
      if (message.account.id !== accountId) return invalid()
      if (snapshot && message.seq <= snapshot.seq) return
      // A missed update sets a floor even if the socket drops before resync.
      minimumSeq = message.seq
      if (message.type === 'snapshot') {
        resyncing = false
        snapshot = trackInventory(message)
        publish({ status: 'reviewRequired', snapshot: message })
      } else if (resyncing) return
      else if (snapshot && message.baseSeq === snapshot.seq) {
        if (!snapshot.advance(message)) return invalid()
        const { current } = snapshot
        const latest = (): LiveImportState => ({
          status: 'reviewRequired',
          ...current(),
        })
        if (!onDelta?.(message, latest)) publish(latest())
      } else {
        resyncing = true
        socket.send(
          JSON.stringify({
            protocolVersion: 1,
            type: 'resync_request',
            runId: message.runId,
            captureSession: message.captureSession,
            lastAppliedSeq: snapshot?.seq ?? 0,
            reason: 'sequence_gap',
          })
        )
        publish({ status: 'resyncing' })
      }
    }
  }
  connect()
  return () => {
    clearTimeout(timer)
    const socket = current
    current = undefined
    socket?.close(1000)
  }
}
