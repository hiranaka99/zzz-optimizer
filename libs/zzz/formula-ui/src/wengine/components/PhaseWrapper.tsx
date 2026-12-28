import type { WengineKey } from '@genshin-optimizer/zzz/consts'
import { own } from '@genshin-optimizer/zzz/formula'
import type { ReactNode } from 'react'
import { useZzzCalcContext } from '../../hooks'

export function PhaseWrapper({
  wKey,
  children,
}: {
  wKey: WengineKey
  children: (phase: number) => ReactNode
}) {
  const calc = useZzzCalcContext()
  if (!calc?.compute(own.common.count.sheet(wKey)).val) return children(1)
  return children(calc.compute(own.wengine.phase).val)
}
