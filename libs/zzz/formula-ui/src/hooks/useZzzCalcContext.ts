import { CalcContext, TagContext } from '@genshin-optimizer/game-opt/formula-ui'
import type { Calculator } from '@genshin-optimizer/zzz/formula'
import { use, useMemo } from 'react'

export function useZzzCalcContext(enabled = true) {
  const _calc = enabled ? (use(CalcContext) as Calculator | null) : null
  const tag = enabled ? use(TagContext) : undefined

  return useMemo(() => tag && _calc?.withTag(tag), [_calc, tag])
}
