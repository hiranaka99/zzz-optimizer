import type { LocationKey } from '@genshin-optimizer/zzz/consts'
import {
  type Equipment,
  type GearSlot,
  isDisc,
  occupant,
  slotOf,
  type ZzzDatabase,
} from '@genshin-optimizer/zzz/db'
import {
  useDatabaseContext,
  useInventoryLocked,
  useOutdated,
} from '@genshin-optimizer/zzz/db-ui'
import type { IDisc, IWengine } from '@genshin-optimizer/zzz/schema'
import { useCallback, useEffect, useState } from 'react'

export type GearKind = 'discs' | 'wengines'

export const kindOf = (piece: Equipment): GearKind =>
  isDisc(piece) ? 'discs' : 'wengines'

export type GearMove = {
  /** Who had the piece before. Empty for the inventory. */
  from: LocationKey
  moved: Equipment
  /** What the new owner had in the slot. It went to `from`. */
  displaced: Equipment | undefined
  /** An ID can be reused once its piece is gone. */
  identities: { moved: symbol; displaced: symbol | undefined }
}

type GearMessage =
  | { move: GearMove; result?: undefined }
  | { move?: undefined; result: 'undone' | 'stale' | 'failed' }
export type GearNotice = GearMessage & { kind: GearKind }

function undoMove(
  database: ZzzDatabase,
  { from, moved, displaced, identities }: GearMove
) {
  const manager = database[kindOf(moved)]
  const slot = slotOf(moved)
  const wornBy = (agent: LocationKey, id = '') =>
    !agent || occupant(database.chars.get(agent), slot) === id
  // Compare assignments only. A later lock or level edit must survive Undo.
  const unchanged = (piece: Equipment, identity: symbol | undefined) => {
    const now = manager.get(piece.id)
    return (
      now?.location === piece.location &&
      slotOf(now) === slot &&
      manager.identity(piece.id) === identity
    )
  }
  if (
    !unchanged(moved, identities.moved) ||
    (displaced && !unchanged(displaced, identities.displaced)) ||
    !wornBy(moved.location, moved.id) ||
    !wornBy(from, displaced?.id)
  )
    return false

  // The data manager swaps both sides when setting an occupied slot. When the
  // source was the inventory, re-equip the old occupant to reverse the swap.
  return displaced && !from
    ? manager.set(displaced.id, { location: moved.location })
    : manager.set(moved.id, { location: from })
}

/** Saves gear and keeps what to say about it, for the shown database only. */
export function useGearMove() {
  const { database } = useDatabaseContext()
  const locked = useInventoryLocked()
  const outdated = useOutdated()
  const [state, setState] = useState<{
    database: ZzzDatabase
    notice?: GearNotice
  }>({ database })
  if (state.database !== database || (locked && state.notice))
    setState({ database })
  const { notice } = state
  const setNotice = useCallback(
    (notice?: GearNotice) => setState({ database, notice }),
    [database]
  )
  const dismiss = useCallback(() => setNotice(undefined), [setNotice])

  const save = useCallback(
    (
      kind: GearKind,
      original: Equipment | undefined,
      slot: GearSlot | undefined,
      to: LocationKey | undefined,
      write: () => string | false
    ) => {
      const manager = database[kind]
      const from = original?.location ?? ''
      const replacedId = to && slot && occupant(database.chars.get(to), slot)
      const id = write()
      const moved = id ? manager.get(id) : undefined
      if (!moved) {
        setNotice({ kind, result: 'failed' })
        return { status: 'failed' as const }
      }
      // Only a save that actually changes equipment needs an Undo action.
      if (moved.location === from)
        return { status: 'saved' as const, id: moved.id }
      const displaced = replacedId ? manager.get(replacedId) : undefined
      setNotice({
        kind,
        move: {
          from,
          moved,
          displaced,
          identities: {
            moved: manager.identity(moved.id),
            displaced: displaced && manager.identity(displaced.id),
          },
        },
      })
      return { status: 'moved' as const, id: moved.id }
    },
    [database, setNotice]
  )

  /** Without an ID, this adds a new disc. */
  const saveDisc = useCallback(
    (...args: [string, Partial<IDisc>] | [undefined, IDisc]) => {
      const [id, changes] = args
      const { discs } = database
      const original = discs.get(id)
      return save(
        'discs',
        original,
        changes.slotKey ?? original?.slotKey,
        changes.location,
        () =>
          id === undefined
            ? discs.new(changes)
            : !!original && discs.set(id, changes) && id
      ).status
    },
    [database, save]
  )
  /** Without an ID, this adds a new W-Engine. */
  const saveWengine = useCallback(
    (...args: [string, Partial<IWengine>] | [undefined, IWengine]) => {
      const [id, changes] = args
      const { wengines } = database
      const original = wengines.get(id)
      return save('wengines', original, 'wengine', changes.location, () =>
        id === undefined
          ? wengines.new(changes)
          : !!original && wengines.set(id, changes) && id
      )
    },
    [database, save]
  )

  const move = notice?.move
  useEffect(() => {
    if (!move) return
    // IDs can be reused even before React renders the removal.
    return database[kindOf(move.moved)].followAny((id, reason) => {
      if (
        reason === 'remove' &&
        (id === move.moved.id || id === move.displaced?.id)
      )
        dismiss()
    })
  }, [database, move, dismiss])

  const undo = useCallback(() => {
    if (move)
      setNotice({
        kind: kindOf(move.moved),
        result: undoMove(database, move) ? 'undone' : 'stale',
      })
  }, [database, move, setNotice])

  return {
    // The app already shows why an outdated tab doesn't save.
    notice:
      outdated && (notice?.result === 'failed' || notice?.result === 'stale')
        ? undefined
        : notice,
    saveDisc,
    saveWengine,
    undo,
    dismiss,
  }
}
