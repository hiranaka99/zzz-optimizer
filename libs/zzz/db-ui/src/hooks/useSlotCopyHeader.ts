import { followSlotCopies, slotCopyHeader } from '@genshin-optimizer/zzz/db'
import { useSyncExternalStore } from 'react'

/** The header of the slot's saved copy, if it has one. */
export function useSlotCopyHeader(slot: number) {
  return useSyncExternalStore(followSlotCopies, () => slotCopyHeader(slot))
}
