import type {
  DiscMainStatKey,
  DiscRarityKey,
  DiscSlotKey,
  DiscSubStatKey,
  SpecialtyKey,
} from '@genshin-optimizer/zzz/consts'

// ZZZ-Fetcher v1, https://github.com/hiranaka99/ZZZ-Fetcher/blob/0cc4715/docs/live-import-contract.md
// Keys arrive as strings. Resolve them against the local catalog before import.
// Absent flags and potential are unknown, never implicit false or zero.
export type VerifiedAccount = {
  status: 'verified'
  id: string
  region: string
  uid: number
}

export type LiveSubstat = { key: DiscSubStatKey; upgrades: number }
export type LiveDisc = {
  id: string
  setKey: string
  slotKey: DiscSlotKey
  level: number
  rarity: DiscRarityKey
  mainStatKey: DiscMainStatKey
  location: string
  substats: LiveSubstat[]
  lock?: boolean | undefined
  trash?: boolean | undefined
}
export type LiveWengine = {
  id: string
  key: string
  level: number
  modification: number
  phase: number
  location: string
  lock?: boolean | undefined
}
export type LiveAgent = {
  id: string
  key: string
  specialty: SpecialtyKey
  level: number
  promotion: number
  mindscape: number
  core: number
  basic: number
  special: number
  dodge: number
  chain: number
  assist: number
  potential?: number | undefined
}
export type LiveSnapshot = {
  protocolVersion: 1
  type: 'snapshot'
  runId: string
  captureSession: number
  seq: number
  account: VerifiedAccount
  discs: LiveDisc[]
  wengines: LiveWengine[]
  agents: LiveAgent[]
}
