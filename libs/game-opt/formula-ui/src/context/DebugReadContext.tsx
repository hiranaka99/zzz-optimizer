import { shouldShowDevComponents } from '@genshin-optimizer/common/util'
import type { Tag } from '@genshin-optimizer/game-opt/engine'
import type { BaseRead } from '@genshin-optimizer/pando/engine'
import { createContext, useCallback, useContext } from 'react'
import { TagContext } from './TagContext'

export type DebugReadTarget = {
  read: BaseRead
  tag: Tag
}

export const SetDebugTargetContext = createContext<
  ((target: DebugReadTarget) => void) | undefined
>(undefined)

/**
 * Open the debug modal for a read. tag defaults to local `TagContext`.
 * Undefined where there is no debug modal to open.
 */
export function useSetDebugTarget():
  | ((read: BaseRead, tag?: Tag) => void)
  | undefined {
  const setTarget = useContext(SetDebugTargetContext)
  const contextTag = useContext(TagContext)
  const setDebugTarget = useCallback(
    (read: BaseRead, tag?: Tag) => {
      setTarget?.({ read, tag: tag ?? contextTag })
    },
    [setTarget, contextTag]
  )
  return shouldShowDevComponents && setTarget ? setDebugTarget : undefined
}
