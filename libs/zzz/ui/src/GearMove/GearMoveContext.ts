import type { CharacterKey, LocationKey } from '@genshin-optimizer/zzz/consts'
import type { GearSlot } from '@genshin-optimizer/zzz/db'
import { createContext, type RefCallback, useContext } from 'react'
import type { useGearMove } from './useGearMove'

export type GearMoves = {
  saveDisc: ReturnType<typeof useGearMove>['saveDisc']
  moveWengine: (id: string, location: LocationKey) => void
  /** Gives the Agent this piece. Without an ID, takes off what they wear. */
  equip: (
    agent: CharacterKey,
    slot: GearSlot,
    id: string | null | undefined
  ) => void
  dismiss: () => void
  /** A dialog that shows the message while it is the topmost one. */
  outlet: RefCallback<HTMLElement>
}

export const GearMoveContext = createContext<GearMoves | null>(null)

/** The move actions of the screen, which shows one message for all of them. */
export function useGearMoves() {
  const moves = useContext(GearMoveContext)
  if (!moves)
    throw new Error('useGearMoves must be used within GearMoveProvider')
  return moves
}
