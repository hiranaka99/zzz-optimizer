import type { IZZZDatabase } from '../../Interfaces'
import {
  type AccountData,
  type AccountDataBlock,
  decodePulls,
  encodePulls,
  mergeAccountData,
  type PullHistory,
  parseAccountData,
  parseAccountParts,
  parseStoredPulls,
  type StoredPullHistory,
  writeAccountData,
} from '../accountData'
import type { ZzzDatabase } from '../Database'
import { DataEntry } from '../DataEntry'

export type AccountDataResult = {
  received: AccountDataBlock
  /** Pulls that this slot didn't have. */
  newPulls: number
  pullsBefore: number
  /** The slot held another account's data, which is now gone. */
  otherAccount: boolean
  changed: boolean
}

/**
 * Items, Bangboo, signal channels and the rest of what ZZZ-Fetcher reports
 * besides gear and Agents. The pull history is stored on its own, because items
 * change all the time. This entry reads and writes both.
 */
export class AccountDataEntry extends DataEntry<'accountData', AccountData> {
  constructor(database: ZzzDatabase, initial?: AccountData) {
    super(database, 'accountData', () => ({}), initial)
  }
  override validate(obj: unknown) {
    return parseAccountParts(obj)
  }
  private get block(): AccountDataBlock {
    const pullHistory = this.database.pullHistory.get()
    const { channels, pulls } = pullHistory
    const hasHistory = channels.length || pulls.length
    return { ...this.data, ...(hasHistory && { pullHistory }) }
  }
  get isEmpty() {
    return !Object.keys(this.block).length
  }
  /**
   * Merges the `accountData` block of a file or Live Import into this slot.
   * Undefined if it can't be read. Throws if the browser can't store it.
   */
  receive(raw: unknown): AccountDataResult | undefined {
    const received = parseAccountData(raw)
    if (!received || !this.database.isCurrent()) return undefined
    const stored = this.block
    const { data, otherAccount } = mergeAccountData(stored, received)
    const { pullHistory = { channels: [], pulls: [] }, ...parts } = data
    // The pulls go first, as only they may be impossible to read again.
    const newHistory = this.database.pullHistory.replace(pullHistory)
    const changed = this.replace(parts) || newHistory
    const pullsBefore = stored.pullHistory?.pulls.length ?? 0
    return {
      received,
      newPulls: pullHistory.pulls.length - (otherAccount ? 0 : pullsBefore),
      pullsBefore,
      otherAccount,
      changed,
    }
  }
  override exportZOOD(zoodDb: IZZZDatabase) {
    if (!this.isEmpty) zoodDb[this.dataKey] = writeAccountData(this.block)
  }
  /** An upload calls `receive`, which reports what it did. */
  override importZOOD() {}
}

/** Written and exported by `AccountDataEntry`. */
export class PullHistoryEntry extends DataEntry<
  'pullHistory',
  PullHistory,
  StoredPullHistory
> {
  constructor(database: ZzzDatabase, initial?: PullHistory) {
    super(database, 'pullHistory', () => ({ channels: [], pulls: [] }), initial)
  }
  override validate(obj: unknown) {
    return parseStoredPulls(obj)
  }
  override toCache(stored: StoredPullHistory) {
    return decodePulls(stored)
  }
  override deCache(history: PullHistory) {
    return encodePulls(history)
  }
  override exportZOOD() {}
  override importZOOD() {}
}
