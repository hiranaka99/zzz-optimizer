import {
  getConditional,
  validateFormulaRef,
} from '@genshin-optimizer/zzz/formula/validation'
import { type ReactNode, useLayoutEffect, useReducer } from 'react'
import { useDatabaseContext } from './context'

/** Mount calculator consumers only after the current slot has been checked. */
export function ValidatedTeams({ children }: { children?: ReactNode }) {
  const { database } = useDatabaseContext()
  const [, refresh] = useReducer((revision: number) => revision + 1, 0)
  const pending = database.needsFormulaValidation
  useLayoutEffect(() => {
    if (
      database.enableFormulaValidation({
        getConditional,
        validateFormulaRef,
      }) &&
      pending
    )
      refresh()
  }, [database, pending])
  return pending ? null : children
}
