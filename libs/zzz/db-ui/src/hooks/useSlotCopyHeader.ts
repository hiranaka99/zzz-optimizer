import { followSlotCopies, slotCopyHeader } from '@genshin-optimizer/zzz/db'
import { useSyncExternalStore } from 'react'

export function useSlotCopyHeader(slot: number) {
  return useSyncExternalStore(followSlotCopies, () => slotCopyHeader(slot))
}
