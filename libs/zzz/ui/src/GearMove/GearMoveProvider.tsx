import type { CharacterKey, LocationKey } from '@genshin-optimizer/zzz/consts'
import { type GearSlot, occupant, slotOf } from '@genshin-optimizer/zzz/db'
import { useDatabaseContext } from '@genshin-optimizer/zzz/db-ui'
import { Box } from '@mui/material'
import {
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { GearMoveContext } from './GearMoveContext'
import { GearMoveNotice } from './GearMoveNotice'
import { useGearMove } from './useGearMove'

/** Marks the control of a slot, or an element around it, for `focusSlot`. */
export const gearSlotAttribute = (slot: GearSlot) => ({
  'data-gear-slot': slot,
})

/** For when the message that had the focus goes away. */
function focusSlot(scope: ParentNode, slot: GearSlot, fallback?: () => void) {
  const lost = () => document.activeElement === document.body
  if (!lost()) return
  const mark = scope.querySelector<HTMLElement>(`[data-gear-slot="${slot}"]`)
  const control = mark?.matches('button') ? mark : mark?.querySelector('button')
  control?.focus({ preventScroll: true })
  if (!lost()) return
  // The slot can be out of sight, such as on another tab or below a dialog.
  if (scope instanceof HTMLElement) scope.focus({ preventScroll: true })
  else fallback?.()
}

/**
 * Shows one message with Undo for all gear moved by hand in `children`, and
 * keeps it when they suspend.
 */
export function GearMoveProvider({
  agent,
  children,
  moveDuration,
  onFocusLost,
}: {
  /** Whose gear is shown. Another Agent starts without a message. */
  agent?: CharacterKey
  children: ReactNode
  moveDuration?: number
  /** Where to go after Undo if the slot isn't on screen or in a dialog. */
  onFocusLost?: () => void
}) {
  const { database } = useDatabaseContext()
  const { notice, saveDisc, saveWengine, undo, dismiss } = useGearMove()
  const [shownAgent, setShownAgent] = useState(agent)
  if (shownAgent !== agent) {
    setShownAgent(agent)
    dismiss()
  }

  const [outlets, setOutlets] = useState<readonly HTMLElement[]>([])
  const moves = useMemo(
    () => ({
      saveDisc,
      moveWengine: (id: string, location: LocationKey) => {
        saveWengine(id, { location })
      },
      equip(
        agent: CharacterKey,
        slot: GearSlot,
        id: string | null | undefined
      ) {
        const target = id || occupant(database.chars.get(agent), slot)
        if (!target) return
        const change = { location: id ? agent : ('' as const) }
        if (slot === 'wengine') saveWengine(target, change)
        else saveDisc(target, change)
      },
      dismiss,
      outlet(node: HTMLElement | null) {
        if (!node) return
        setOutlets((old) => [...old, node])
        return () => setOutlets((old) => old.filter((other) => other !== node))
      },
    }),
    [database, saveDisc, saveWengine, dismiss]
  )

  const closed = useRef<() => void>(undefined)
  useEffect(() => {
    closed.current?.()
    closed.current = undefined
  })
  const messageRef = useRef<HTMLDivElement>(null)
  function returnFocus() {
    const move = notice?.move
    if (!move) return
    const scope =
      messageRef.current?.closest<HTMLElement>('[role="dialog"]') ?? document
    closed.current = () => focusSlot(scope, slotOf(move.moved), onFocusLost)
  }

  const message = notice && (
    <GearMoveNotice
      notice={notice}
      moveDuration={moveDuration}
      ref={messageRef}
      onUndo={() => {
        returnFocus()
        undo()
      }}
      onClose={(reason) => {
        if (!reason || messageRef.current?.contains(document.activeElement))
          returnFocus()
        dismiss()
      }}
    />
  )
  // Dialogs are added to the end of the page as they open.
  const topmost = outlets.reduce<HTMLElement | undefined>(
    (top, node) =>
      top &&
      top.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING
        ? top
        : node,
    undefined
  )
  return (
    <GearMoveContext.Provider value={moves}>
      {children}
      {message && topmost ? createPortal(message, topmost) : message}
    </GearMoveContext.Provider>
  )
}

/** Put this in a dialog, or the message is outside its focus trap. */
export function GearMoveOutlet() {
  const moves = useContext(GearMoveContext)
  return (
    moves && (
      <Box
        ref={moves.outlet}
        sx={{ '& .MuiSnackbar-root': { bottom: 'max(80px, 12dvh)' } }}
      />
    )
  )
}
