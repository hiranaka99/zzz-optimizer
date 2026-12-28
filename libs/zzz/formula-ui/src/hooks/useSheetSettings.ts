import {
  ConditionalValuesContext,
  SetConditionalContext,
} from '@genshin-optimizer/game-opt/sheet-ui'
import { useContext } from 'react'

/**
 * Squad settings written without a destination. Pickers also read older
 * targeted values. Pass dst: null for fields that only read untargeted rows.
 */
export function useSheetSettings(
  sheet: string,
  { src, dst }: { src: string | null | undefined; dst?: null } = { src: sheet }
) {
  const values = useContext(ConditionalValuesContext)
  const setConditional = useContext(SetConditionalContext)
  function value(name: string) {
    return (
      values.find(
        (c) =>
          c.sheet === sheet &&
          c.src === src &&
          c.condKey === name &&
          (dst === undefined || c.dst === dst)
      )?.condValue ?? 0
    )
  }
  function set(name: string, next: number) {
    if (src) setConditional(sheet, name, src, null, next)
  }
  return { value, set }
}
