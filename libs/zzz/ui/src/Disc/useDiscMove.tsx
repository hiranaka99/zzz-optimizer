import type { LocationKey } from '@genshin-optimizer/zzz/consts'
import { useCallback } from 'react'
import { GearMoveNotice, useGearMove } from '../GearMove'

/** How long the inventory shows a move. */
export const DISC_MOVE_DURATION_MS = 10000

export function useDiscMove() {
  const { notice, saveDisc, undo, dismiss } = useGearMove()
  const moveDisc = useCallback(
    (id: string, location: LocationKey) => {
      saveDisc(id, { location })
    },
    [saveDisc]
  )
  const moveNotice = notice && (
    <GearMoveNotice
      notice={notice}
      moveDuration={DISC_MOVE_DURATION_MS}
      onUndo={undo}
      onClose={() => dismiss()}
    />
  )
  return { moveDisc, moveNotice }
}
